import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const migrationName = '20261202090000_contain_legacy_browser_write_authority.sql';
const migration = read(`supabase/migrations/${migrationName}`);
const allMigrations = fs
  .readdirSync(path.join(root, 'supabase/migrations'))
  .filter((name) => name.endsWith('.sql'))
  .sort();
const laterMigrations = allMigrations.filter((name) => name > migrationName);

const stripComments = (sql) => sql.replace(/--.*$/gm, '');
const statements = (sql) =>
  stripComments(sql)
    .split(';')
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
const tableList = (fragment) =>
  fragment
    .replace(/"/g, '')
    .split(',')
    .map((s) => s.trim().replace(/^table\s+/i, '').replace(/^public\./i, ''))
    .filter(Boolean)
    .sort();

// Every legacy public table that carried browser-role grants on 2026-12-02.
const legacyTables = [
  'account_balances',
  'aliases',
  'assets',
  'audit_logs',
  'capital_allocation_requests',
  'crypto_deposit_events',
  'custody_addresses',
  'deposit_addresses',
  'deposits',
  'documents',
  'holdings',
  'investment_portfolios',
  'leads',
  'ledger_entries',
  'login_history',
  'market_signals',
  'notifications',
  'onboarding_drafts',
  'onchain_transactions',
  'organizations',
  'payment_intents',
  'platform_deposit_addresses',
  'portfolios',
  'protocols',
  'provider_events',
  'rebalancing_events',
  'risk_scores',
  'strategies',
  'strategy_allocations',
  'subscriptions',
  'theses',
  'thesis_criteria',
  'thesis_decisions',
  'thesis_evaluations',
  'thesis_evidence',
  'thesis_revealed_observations',
  'transactions',
  'transfer_aliases',
  'trusted_devices',
  'user_deposit_intents',
  'user_roles',
  'wallet_transactions',
  'wallets',
  'whale_signals',
  'withdrawal_addresses',
  'withdrawal_requests',
  'yields',
];
const noBrowserAccess = [
  'aliases',
  'audit_logs',
  'transfer_aliases',
  'user_deposit_intents',
  'withdrawal_addresses',
];
const referenceTables = ['assets', 'market_signals', 'protocols', 'whale_signals'];
// Deny-all read policies (using false): no browser grant is restored.
const denyAllReads = [
  'deposit_addresses',
  'deposits',
  'leads',
  'onchain_transactions',
  'platform_deposit_addresses',
];
const allowedGrants = {
  onboarding: /^grant insert, update on table public\.onboarding_drafts to authenticated$/i,
  'read-receipt': /^grant update \(read_at\) on table public\.notifications to authenticated$/i,
  treasury: new RegExp(
    '^grant execute on function public\\.assert_treasury_super_admin\\(uuid\\) ' +
      'to authenticated$',
    'i',
  ),
};
const migrationStatements = statements(migration);

test('containment drops every legacy browser write and public-read policy', () => {
  for (const [policy, table] of [
    ['transfer_aliases_insert_own', 'transfer_aliases'],
    ['transfer_aliases_update_own', 'transfer_aliases'],
    ['transfer_aliases_delete_own', 'transfer_aliases'],
    ['transfer_aliases_select_verified', 'transfer_aliases'],
    ['withdrawal_addresses_insert_own', 'withdrawal_addresses'],
    ['withdrawal_addresses_update_own', 'withdrawal_addresses'],
    ['withdrawal_addresses_delete_own', 'withdrawal_addresses'],
    ['Anyone can read aliases', 'aliases'],
    ['User can insert own alias', 'aliases'],
    ['User can update own alias', 'aliases'],
    ['Users can insert own deposits', 'user_deposit_intents'],
    ['trusted_devices_insert_own', 'trusted_devices'],
    ['trusted_devices_update_own', 'trusted_devices'],
    ['notifications_insert_own', 'notifications'],
    ['organizations_update_own', 'organizations'],
    ['User can create payment intent', 'payment_intents'],
    ['leads_insert_public', 'leads'],
  ]) {
    assert.ok(
      migrationStatements.includes(`drop policy if exists "${policy}" on public.${table}`),
      `missing drop of ${policy} on ${table}`,
    );
  }
  assert.doesNotMatch(migration, /create policy/i);
});

test('containment resets browser-role privileges on every legacy table by name', () => {
  const revokes = migrationStatements.filter((s) =>
    /^revoke all privileges on table .* from anon, authenticated$/i.test(s),
  );
  assert.equal(revokes.length, 1);
  const listed = tableList(
    revokes[0]
      .replace(/^revoke all privileges on table /i, '')
      .replace(/ from anon, authenticated$/i, ''),
  );
  assert.deepEqual(listed, [...legacyTables].sort());
  for (const s of migrationStatements.filter((x) => /^(grant|revoke|drop policy) /i.test(x))) {
    assert.doesNotMatch(s, /\bpublic\.profiles\b/, `profiles is governed by #109: ${s}`);
  }
  assert.doesNotMatch(stripComments(migration), /\bdo \$\$|execute format|for \w+ in select/i);
});

test('containment re-grants only reads, the owner draft and notification read receipts', () => {
  const grants = migrationStatements.filter((s) => /^grant /i.test(s));
  const expectedAuthenticatedReads = legacyTables
    .filter((t) => !noBrowserAccess.includes(t) && !denyAllReads.includes(t))
    .sort();
  const seen = new Set();
  for (const grant of grants) {
    let match;
    if ((match = /^grant select on table (.+) to authenticated$/i.exec(grant))) {
      assert.deepEqual(tableList(match[1]), expectedAuthenticatedReads);
      seen.add('authenticated-select');
    } else if ((match = /^grant select on table (.+) to anon$/i.exec(grant))) {
      assert.deepEqual(tableList(match[1]), referenceTables);
      seen.add('anon-select');
    } else {
      const kind = Object.keys(allowedGrants).find((k) => allowedGrants[k].test(grant));
      assert.ok(kind, `unexpected grant in containment migration: ${grant}`);
      seen.add(kind);
    }
  }
  assert.deepEqual(
    [...seen].sort(),
    ['anon-select', 'authenticated-select', 'onboarding', 'read-receipt', 'treasury'],
  );
});

test('containment stops new public tables inheriting browser privileges', () => {
  for (const kind of ['tables', 'sequences']) {
    assert.ok(
      migrationStatements.includes(
        'alter default privileges for role postgres in schema public ' +
          `revoke all on ${kind} from anon, authenticated`,
      ),
      `default ${kind} privileges still reach browser roles`,
    );
  }
});

test('containment preserves data, RLS and service_role authority', () => {
  const code = stripComments(migration);
  assert.doesNotMatch(code, /\bdrop table\b|\bdelete from\b|\btruncate\b|\bupdate public\./i);
  assert.doesNotMatch(code, /disable row level security|no force row level security/i);
  for (const s of migrationStatements.filter((x) => /^(grant|revoke) /i.test(x))) {
    if (/function public\.assert_treasury_super_admin\(uuid\)/i.test(s)) continue;
    assert.doesNotMatch(s, /\bservice_role\b/, `service_role privilege changed: ${s}`);
  }
});

test('every public table in tracked history is contained or revoked from browser roles', () => {
  const revokedByName = new Set();
  const created = new Set();
  for (const name of allMigrations) {
    const sql = read(`supabase/migrations/${name}`);
    for (const m of stripComments(sql).matchAll(
      /create table (?:if not exists )?"?public"?\."?([a-z0-9_]+)"?/gi,
    )) {
      created.add(m[1].toLowerCase());
    }
    for (const s of statements(sql)) {
      const m = /^revoke all (?:privileges )?on (.+?) from (.+)$/i.exec(s);
      if (!m || /\bfunction\b|\bschema\b/i.test(m[1])) continue;
      const roles = m[2].replace(/"/g, '').toLowerCase();
      if (!/\banon\b/.test(roles) || !/\bauthenticated\b/.test(roles)) continue;
      for (const t of tableList(m[1])) revokedByName.add(t.toLowerCase());
    }
  }
  assert.ok(created.size > legacyTables.length);
  const uncovered = [...created].filter((t) => !legacyTables.includes(t) && !revokedByName.has(t));
  assert.deepEqual(uncovered, [], `tables without browser revoke: ${uncovered.join(', ')}`);
});

test('later migrations do not restore browser write authority', () => {
  const contained = `public\\.(?:${legacyTables.join('|')})\\b`;
  const fullyContained = `public\\.(?:${noBrowserAccess.join('|')})\\b`;
  const browserRole = '\\b(?:anon|authenticated)\\b';
  for (const name of laterMigrations) {
    const sql = stripComments(read(`supabase/migrations/${name}`));
    assert.doesNotMatch(
      sql,
      new RegExp(
        `grant\\s+(?:all|insert|update|delete|truncate|trigger|references)[^;]*\\b` +
          `${contained}[^;]*${browserRole}`,
        'i',
      ),
      `${name} re-grants browser write on a contained table`,
    );
    assert.doesNotMatch(
      sql,
      new RegExp(`grant[^;]*\\b${fullyContained}[^;]*${browserRole}`, 'i'),
      `${name} re-grants browser access to a fully contained table`,
    );
    assert.doesNotMatch(
      sql,
      new RegExp(
        `create policy[^;]*on\\s+(?:"?public"?\\.)?"?(?:${legacyTables.join('|')})"?\\s+` +
          'for\\s+(?:all|insert|update|delete)',
        'i',
      ),
      `${name} re-creates a browser write policy on a contained table`,
    );
    assert.doesNotMatch(
      sql,
      new RegExp(`alter default privileges[^;]*\\bgrant\\b[^;]*${browserRole}`, 'i'),
      `${name} restores default browser privileges`,
    );
  }
});

test('treasury super-admin assertion requires an aal2 session and fails closed', () => {
  const start = migration.indexOf('create or replace function public.assert_treasury_super_admin(');
  const end = migration.indexOf('$$;', start);
  assert.ok(start > -1 && end > start, 'assert_treasury_super_admin is redefined');
  const body = migration.slice(start, end);
  assert.match(body, /\(p_actor_id uuid\)\s+returns void/i);
  assert.match(body, /security definer/i);
  assert.match(body, /set search_path = pg_catalog, public/i);
  assert.match(
    body,
    new RegExp(
      "if coalesce\\(auth\\.jwt\\(\\) ->> 'aal', ''\\) <> 'aal2' then\\s+" +
        "raise exception 'treasury command requires multi-factor authentication \\(aal2\\)';",
    ),
  );
  assert.match(body, /public\.current_authenticated_principal_id\(\)/);
  assert.match(body, /r\.role = 'super_admin'/);
  assert.match(body, /p\.compliance_status in \('suspended', 'revoked'\)/);
  assert.ok(
    migrationStatements.includes(
      'revoke all on function public.assert_treasury_super_admin(uuid) from public, anon, service_role',
    ),
  );
  assert.ok(
    migrationStatements.includes(
      'grant execute on function public.assert_treasury_super_admin(uuid) to authenticated',
    ),
  );
  for (const name of laterMigrations) {
    const sql = read(`supabase/migrations/${name}`);
    if (/function public\.assert_treasury_super_admin/i.test(sql)) {
      assert.match(sql, /<> 'aal2'/, `${name} redefines the treasury assertion without aal2`);
    }
  }
});

test('database authorization test applies the tracked containment migration', () => {
  const run = read('supabase/test/legacy-browser-authority/run.sql');
  assert.match(
    run,
    new RegExp(`\\\\ir \\.\\./\\.\\./migrations/${migrationName.replace('.', '\\.')}`),
  );
  const applied = run.indexOf(migrationName);
  for (const scenario of [
    'before: owner can self-verify transfer alias',
    'before: anon reads verified transfer alias',
    'before: anon enumerates aliases',
    'before: owner can rewrite notification title',
    'before: owner can update organization',
    'before: super_admin treasury assert passes without aal2',
  ]) {
    const at = run.indexOf(scenario);
    assert.ok(at > -1 && at < applied, `missing pre-containment scenario: ${scenario}`);
  }
  for (const scenario of [
    'owner cannot insert transfer alias',
    'owner cannot update transfer alias',
    'anon cannot read transfer aliases',
    'owner cannot set verified_at on withdrawal addresses',
    'anon cannot read aliases',
    'owner cannot insert user_deposit_intents',
    'owner cannot insert trusted_devices',
    'owner can mark own notification read',
    'owner cannot change notification title',
    "owner cannot mark another user''s notification read",
    'owner cannot update organization',
    'owner reads own organization',
    'owner can save own onboarding draft',
    "owner cannot write another user''s onboarding draft",
    'anon can read assets reference data',
    'anon cannot insert into wallets',
    'service role still writes transfer aliases',
    'service role still reads notifications',
    'service_role table grants unchanged',
    'treasury super admin assert fails without aal claim',
    'treasury super admin assert passes with aal2',
    'non-super-admin fails even with aal2',
    'new public tables grant nothing to browser roles by default',
  ]) {
    const at = run.indexOf(scenario);
    assert.ok(at > applied, `missing post-containment scenario: ${scenario}`);
  }
  const fixture = read('supabase/test/legacy-browser-authority/fixture.sql');
  for (const table of legacyTables) {
    assert.match(
      fixture,
      new RegExp(`create table public\\.${table} \\(`),
      `fixture lacks ${table}`,
    );
  }
  assert.match(fixture, /create function auth\.jwt\(\)/);
});
