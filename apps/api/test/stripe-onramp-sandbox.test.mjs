import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  createSandboxOnrampSession,
  observeSandboxOnrampSession,
  SupabaseSandboxOnrampStore,
  SANDBOX_NOTICE_VERSION,
} from '../dist/stripe-onramp-sandbox.js';
const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const authSubject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const otherAuthSubject = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const intent = '33333333-3333-4333-8333-333333333333';
const route = '44444444-4444-4444-8444-444444444444';
const addr = '0x' + '12'.repeat(20);
test('staged migration source never grants runtime authority before consent or approval from service credentials', async () => {
  const sessionSql = await readFile(new URL(
    '../../../supabase/dev-migrations/20261216130000_sandbox_stripe_onramp_sessions.sql', import.meta.url), 'utf8');
  const consentSql = await readFile(new URL(
    '../../../supabase/dev-migrations/20261216150000_stripe_onramp_sandbox_consent.sql', import.meta.url), 'utf8');
  assert.equal((sessionSql.match(/raise exception 'onramp consent migration required'/g) ?? []).length, 2);
  assert.doesNotMatch(sessionSql, /^\s*grant\s/im);
  assert.doesNotMatch(consentSql, /^\s*create\s+role\s/im);
  assert.match(consentSql, /pg_catalog\.pg_auth_members/);
  assert.match(consentSql, /pg_catalog\.pg_shdepend/);
  const grants = [...consentSql.matchAll(/^\s*grant\s+([\s\S]*?)\s+to\s+([a-z_]+);/gim)]
    .map(match => [match[1].replace(/\s+/g, ' ').trim(), match[2], match.index]);
  assert.deepEqual(grants.map(([permission, role]) => [permission, role]), [
    ['select on public.stripe_onramp_sandbox_sessions', 'service_role'],
    ['execute on function public.reserve_stripe_onramp_sandbox(uuid,uuid,text), public.bind_stripe_onramp_sandbox(uuid,uuid,text), public.get_stripe_onramp_test_consent(uuid,uuid)', 'service_role'],
    ['usage on schema public', 'neptlium_onramp_test_operator'],
    ['execute on function public.record_stripe_onramp_test_eligibility(uuid,uuid,text,timestamptz), public.record_stripe_onramp_test_consent(uuid,uuid,text,text), public.revoke_stripe_onramp_test_consent(uuid,uuid)', 'neptlium_onramp_test_operator'],
  ]);
  const lastConsentDefinition = consentSql.lastIndexOf('create or replace function public.bind_stripe_onramp_sandbox');
  assert.ok(lastConsentDefinition > 0 && grants.every(([, , position]) => position > lastConsentDefinition));
});
test('first session migration is atomic and inert until consent installation', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create role authenticator noinherit; grant anon,authenticated,service_role to authenticator; create schema auth;
      create table auth.users(id uuid primary key);
      create table public.identity_principals(id uuid primary key);
      create table public.funding_intents(id uuid primary key,owner_id uuid not null references public.identity_principals(id),environment text,asset text,network text,rail text,state text);
      create table public.deposit_routes(id uuid primary key,owner_id uuid not null references public.identity_principals(id),funding_intent_id uuid,environment text,asset text,network text,deposit_address text,status text,memo_or_tag text);
      insert into auth.users values ('${authSubject}'),('${otherAuthSubject}');
      insert into public.identity_principals values ('${owner}'),('${other}');
      insert into funding_intents values ('${intent}','${owner}','test','USDC','BASE','USDC_BASE','authorized');
      insert into deposit_routes values ('${route}','${owner}','${intent}','test','USDC','BASE','${addr}','active',null);`);
    const migration = await readFile(
      new URL(
        '../../../supabase/dev-migrations/20261216130000_sandbox_stripe_onramp_sessions.sql',
        import.meta.url,
      ),
      'utf8',
    );
    // Reproduce an interrupted statement-by-statement migration after the
    // SECURITY DEFINER functions exist but before privileges are revoked.
    // Separate database calls prevent implicit single-query atomicity from
    // hiding a missing explicit outer transaction.
    assert.match(migration, /^(?:--[^\n]*\n)*begin;\n/i);
    assert.match(migration, /\ncommit;\s*$/i);
    const revokeMarker = 'revoke all on function public.reserve_stripe_onramp_sandbox';
    assert.equal(migration.split(revokeMarker).length, 2);
    await db.exec(migration.slice(0, migration.indexOf(revokeMarker)));
    await assert.rejects(db.exec('select 1/0'), /division by zero/i);
    await db.exec('rollback');
    const rolledBack = await db.query(`select
      to_regclass('public.stripe_onramp_sandbox_sessions') as sessions,
      to_regprocedure('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)') as reserve,
      to_regprocedure('public.bind_stripe_onramp_sandbox(uuid,uuid,text)') as bind`);
    assert.deepEqual(rolledBack.rows[0], { sessions: null, reserve: null, bind: null });
    await db.exec('create role unexpected_acl');
    for (const privilege of ['execute on functions', 'select on tables']) {
      await db.exec('alter default privileges grant ' + privilege + ' to unexpected_acl');
      await assert.rejects(db.exec(migration), /unsafe pre-consent runtime ACL/);
      await db.exec('rollback');
      const absent = await db.query(`select
        to_regclass('public.stripe_onramp_sandbox_sessions') as sessions,
        to_regprocedure('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)') as reserve,
        to_regprocedure('public.bind_stripe_onramp_sandbox(uuid,uuid,text)') as bind`);
      assert.deepEqual(absent.rows[0], { sessions: null, reserve: null, bind: null });
      await db.exec('alter default privileges revoke ' + privilege + ' from unexpected_acl');
    }
    await db.exec('grant service_role to anon with inherit false, set true');
    const assumption = await db.query("select pg_has_role('anon','service_role','USAGE') as inherited, pg_has_role('anon','service_role','SET') as assumable");
    assert.deepEqual(assumption.rows[0], { inherited: false, assumable: true });
    await assert.rejects(db.exec(migration), /unsafe pre-consent runtime ACL/);
    await db.exec('rollback');
    const absentAfterRoleGrant = await db.query("select to_regclass('public.stripe_onramp_sandbox_sessions') as sessions");
    assert.equal(absentAfterRoleGrant.rows[0].sessions, null);
    await db.exec('revoke service_role from anon');
    // Non-inherited owner access must also roll back the otherwise inert stage.
    await db.exec('grant postgres to service_role with inherit false, set true');
    const ownerPath = await db.query("select pg_has_role('service_role','postgres','USAGE') as inherited, pg_has_role('service_role','postgres','SET') as assumable");
    assert.deepEqual(ownerPath.rows[0], { inherited: false, assumable: true });
    await assert.rejects(db.exec(migration), /unsafe pre-consent runtime ACL/);
    await db.exec('rollback');
    const absentAfterOwnerGrant = await db.query(`select
      to_regclass('public.stripe_onramp_sandbox_sessions') as sessions,
      to_regprocedure('public.reserve_stripe_onramp_sandbox(uuid,uuid,text)') as reserve,
      to_regprocedure('public.bind_stripe_onramp_sandbox(uuid,uuid,text)') as bind`);
    assert.deepEqual(absentAfterOwnerGrant.rows[0], { sessions: null, reserve: null, bind: null });
    await db.exec('revoke postgres from service_role');
    await db.exec(migration);
    const reserve = () =>
      db.query('select public.reserve_stripe_onramp_sandbox($1,$2,$3)', [owner, intent, addr]);
    const bind = () =>
      db.query('select public.bind_stripe_onramp_sandbox($1,$2,$3)', [owner, intent, 'cos_one']);
    // Even a valid owner and exact authorized route cannot mint before consent.
    await assert.rejects(reserve(), /onramp consent migration required/);
    await assert.rejects(bind(), /onramp consent migration required/);
    for (const role of ['anon', 'authenticated', 'service_role', 'authenticator']) {
      for (const rpc of [
        'public.reserve_stripe_onramp_sandbox(uuid,uuid,text)',
        'public.bind_stripe_onramp_sandbox(uuid,uuid,text)',
      ]) {
        const effective = await db.query(
          "select has_function_privilege($1::name,$2::text,'EXECUTE') as allowed",
          [role, rpc],
        );
        assert.equal(effective.rows[0].allowed, false, `${role}: ${rpc}`);
      }
      const table = await db.query(
        "select has_table_privilege($1::name,'public.stripe_onramp_sandbox_sessions','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as allowed",
        [role],
      );
      assert.equal(table.rows[0].allowed, false, role);
      await db.exec('set role ' + role);
      await assert.rejects(reserve(), /permission denied/);
      await assert.rejects(bind(), /permission denied/);
      await assert.rejects(db.query('select * from public.stripe_onramp_sandbox_sessions'), /permission denied/);
      await db.exec('reset role');
    }
    assert.equal(
      (await db.query('select count(*)::int as n from stripe_onramp_sandbox_sessions')).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});
function fixture(changes = {}) {
  const calls = [];
  const result = {
    object: 'crypto.onramp_session',
    id: 'cos_test',
    livemode: false,
    status: 'initialized',
    client_secret: 'cos_test_secret_fixture',
    transaction_details: {
      destination_currency: 'usdc',
      destination_network: 'base',
      destination_currencies: ['usdc'],
      destination_networks: ['base'],
      wallet_addresses: { base: addr },
      lock_wallet_address: true,
    },
  };
  const deps = {
    sandboxApproved: true,
    stripeTestKey: 'sk_test_fixture',
    consent: {
      find: async () => ({
        ownerId: owner,
        fundingIntentId: intent,
        environment: 'TEST',
        noticeVersion: SANDBOX_NOTICE_VERSION,
        acceptedAt: '2026-01-01T00:00:00Z',
        revokedAt: null,
        eligibility: 'verified',
      }),
    },
    repository: {
      getFundingIntent: async () => ({
        ownerId: owner,
        id: intent,
        environment: 'TEST',
        asset: 'USDC',
        network: 'BASE',
        rail: 'USDC_BASE',
        state: 'AUTHORIZED',
      }),
      getDepositRoute: async () => ({
        ownerId: owner,
        fundingIntentId: intent,
        asset: 'USDC',
        network: 'BASE',
        status: 'active',
        memoOrTag: null,
        depositAddress: addr,
      }),
    },
    store: {
      findBound: async () => ({
        owner_id: owner,
        funding_intent_id: intent,
        wallet_address: addr,
        environment: 'test',
        stripe_session_id: 'cos_test',
      }),
      reserve: async () => {
        calls.push('reserve');
        return { stripe_session_id: null, created_at: new Date().toISOString() };
      },
      bind: async () => {
        calls.push('bind');
        return { stripe_session_id: 'cos_test' };
      },
    },
    request: async (url, options) => {
      calls.push('provider');
      assert.equal(options.redirect, 'error');
      assert.equal(url, 'https://api.stripe.com/v1/crypto/onramp_sessions');
      assert.equal(options.body.get('wallet_addresses[base]'), addr);
      assert.equal(options.body.get('lock_wallet_address'), 'true');
      return new Response(JSON.stringify({ ...result, ...changes }));
    },
  };
  return { deps, calls };
}
test('session secret only released after durable binding; mode, consent and wallet enforced', async () => {
  const input = { ownerId: owner, fundingIntentId: intent };
  const { deps, calls } = fixture();
  assert.equal(
    (await createSandboxOnrampSession(deps, input)).clientSecret,
    'cos_test_secret_fixture',
  );
  assert.deepEqual(calls, ['reserve', 'provider', 'bind']);
  const denied = fixture();
  await assert.rejects(
    createSandboxOnrampSession({ ...denied.deps, stripeTestKey: 'sk_live_fixture' }, input),
  );
  assert.deepEqual(denied.calls, []);
  await assert.rejects(
    createSandboxOnrampSession(
      { ...denied.deps, consent: { find: async () => null } },
      { ...input, consented: true },
    ),
  );
  assert.deepEqual(denied.calls, []);
  const mismatch = fixture({ livemode: true });
  await assert.rejects(createSandboxOnrampSession(mismatch.deps, input));
  assert.deepEqual(mismatch.calls, ['reserve', 'provider']);
});

const input = { ownerId: owner, fundingIntentId: intent };
const hash = '0x' + 'ab'.repeat(32);
const destinationAllowlistCases = [
  ['expanded networks', { destination_networks: ['base', 'ethereum'] }],
  ['expanded currencies', { destination_currencies: ['usdc', 'eth'] }],
  ['missing networks', { destination_networks: undefined }],
  ['missing currencies', { destination_currencies: undefined }],
  ['malformed currencies', { destination_currencies: 'usdc' }],
  ['malformed networks', { destination_networks: 'base' }],
  ['duplicate network', { destination_networks: ['base', 'base'] }],
  ['duplicate currency', { destination_currencies: ['usdc', 'usdc'] }],
  ['wrong singleton network', { destination_networks: ['ethereum'] }],
  ['wrong singleton currency', { destination_currencies: ['eth'] }],
  ['empty networks', { destination_networks: [] }],
  ['empty currencies', { destination_currencies: [] }],
];

for (const [label, overrides] of destinationAllowlistCases) {
  test(`creation rejects ${label} without binding a session`, async () => {
    const { deps, calls } = fixture({
      transaction_details: {
        destination_currency: 'usdc',
        destination_network: 'base',
        destination_currencies: ['usdc'],
        destination_networks: ['base'],
        wallet_addresses: { base: addr },
        lock_wallet_address: true,
        ...overrides,
      },
    });
    await assert.rejects(createSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['reserve', 'provider']);
  });
  test(`resumption rejects ${label} without binding or disclosing a secret`, async () => {
    const { deps, calls } = observation('requires_payment', overrides);
    deps.store.reserve = async () => ({
      stripe_session_id: 'cos_test',
      created_at: new Date().toISOString(),
    });
    await assert.rejects(createSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['provider-read']);
  });
  test(`observation rejects ${label} without disclosing delivery evidence`, async () => {
    const { deps, calls } = observation('fulfillment_complete', overrides);
    await assert.rejects(observeSandboxOnrampSession(deps, input), /provider response invalid/);
    assert.deepEqual(calls, ['provider-read']);
  });
}

function observation(status, extra = {}, sessionExtra = {}) {
  const { deps, calls } = fixture();
  deps.request = async (url, options) => {
    assert.equal(url, 'https://api.stripe.com/v1/crypto/onramp_sessions/cos_test');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    calls.push('provider-read');
    return new Response(
      JSON.stringify({
        object: 'crypto.onramp_session',
        id: 'cos_test',
        livemode: false,
        status,
        client_secret: 'cos_test_secret_never_return',
        transaction_details: {
          destination_currency: 'usdc',
          destination_network: 'base',
          destination_currencies: ['usdc'],
          destination_networks: ['base'],
          wallet_addresses: { base: addr },
          lock_wallet_address: true,
          destination_amount: '12.345678000000000000',
          transaction_id: hash,
          ...extra,
        },
        ...sessionExtra,
      }),
    );
  };
  return { deps, calls };
}
test('server consent is owner and intent bound, current, test-only and eligibility verified', async () => {
  for (const invalid of [
    { ownerId: other },
    { fundingIntentId: other },
    { environment: 'LIVE' },
    { noticeVersion: 'old' },
    { acceptedAt: 'bad' },
    { acceptedAt: '2999-01-01T00:00:00Z' },
    { revokedAt: '2026-01-02T00:00:00Z' },
    { eligibility: 'restricted' },
    { eligibility: 'unknown' },
  ]) {
    const { deps, calls } = fixture();
    const receipt = await deps.consent.find(owner, intent);
    deps.consent.find = async () => ({ ...receipt, ...invalid });
    await assert.rejects(createSandboxOnrampSession(deps, input), /consent or eligibility/);
    assert.deepEqual(calls, []);
  }
});
test('consent revoked while creating prevents binding and disclosure', async () => {
  const { deps, calls } = fixture();
  const receipt = await deps.consent.find(owner, intent);
  deps.consent.find = async () => (calls.includes('provider') ? null : receipt);
  await assert.rejects(createSandboxOnrampSession(deps, input), /consent or eligibility/);
  assert.deepEqual(calls, ['reserve', 'provider']);
});
test('all documented statuses remain noncanonical, with exact redacted delivery evidence only on completion', async () => {
  for (const [status, state] of Object.entries({
    initialized: 'AWAITING_CUSTOMER',
    requires_payment: 'AWAITING_PAYMENT',
    fulfillment_processing: 'PROVIDER_PROCESSING',
    fulfillment_complete: 'PROVIDER_REPORTED_DELIVERY',
    rejected: 'PROVIDER_REJECTED',
  })) {
    const { deps, calls } = observation(status);
    const output = await observeSandboxOnrampSession(deps, input);
    assert.equal(output.state, state);
    assert.equal(output.canonical, false);
    assert.equal(output.reconciled, false);
    assert.equal(output.spendabilityEstablished, false);
    assert.equal(output.environment, 'TEST');
    assert.deepEqual(
      output.deliveryEvidence,
      status === 'fulfillment_complete'
        ? { amountAtomic: '12345678', transactionHash: hash }
        : null,
    );
    assert.ok(!JSON.stringify(output).includes('secret'));
    assert.deepEqual(calls, ['provider-read']);
  }
});
test('incomplete, invalid or overprecision delivery evidence is unknown, never a balance', async () => {
  for (const extra of [
    { destination_amount: '0.0000001' },
    { destination_amount: 2 },
    { destination_amount: '0' },
    { destination_amount: '1e2' },
    { transaction_id: null },
    { transaction_id: 'bad' },
    { transaction_id: '0x' + '0'.repeat(64) },
  ]) {
    const { deps } = observation('fulfillment_complete', extra);
    assert.equal((await observeSandboxOnrampSession(deps, input)).deliveryEvidence, null);
  }
});
test('unbound, cross-owner, cross-intent or mismatched routes stop before external read', async () => {
  for (const invalid of [
    null,
    { owner_id: other },
    { funding_intent_id: other },
    { wallet_address: '0x' + '34'.repeat(20) },
    { environment: 'live' },
    { stripe_session_id: 'cos_bad/other' },
  ]) {
    const { deps, calls } = observation('initialized');
    const original = await deps.store.findBound(owner, intent);
    deps.store.findBound = async () => (invalid === null ? null : { ...original, ...invalid });
    await assert.rejects(observeSandboxOnrampSession(deps, input));
    assert.deepEqual(calls, []);
  }
});
test('mode, object, session, unknown status or provider destination mismatches reject', async () => {
  for (const [status, extra, sessionExtra] of [
    ['future', {}, {}],
    ['initialized', { lock_wallet_address: false }, {}],
    ['initialized', { destination_currency: 'eth' }, {}],
    ['initialized', { destination_network: 'ethereum' }, {}],
    ['initialized', { wallet_addresses: { base: '0x' + '34'.repeat(20) } }, {}],
    ['initialized', {}, { livemode: true }],
    ['initialized', {}, { id: 'cos_other' }],
    ['initialized', {}, { object: 'other' }],
  ]) {
    const { deps } = observation(status, extra, sessionExtra);
    await assert.rejects(observeSandboxOnrampSession(deps, input));
  }
});
test('read-only bound lookup filters exact owner, intent and test mode; denies invalid keys and duplicates', async () => {
  let calls = 0;
  const row = {
    owner_id: owner,
    funding_intent_id: intent,
    wallet_address: addr,
    environment: 'test',
    stripe_session_id: 'cos_test',
  };
  const store = new SupabaseSandboxOnrampStore(
    'https://local.invalid',
    'sb_secret_fixture',
    async (url, options) => {
      calls++;
      assert.equal(url.origin, 'https://local.invalid');
      assert.equal(url.searchParams.get('owner_id'), 'eq.' + owner);
      assert.equal(url.searchParams.get('funding_intent_id'), 'eq.' + intent);
      assert.equal(url.searchParams.get('environment'), 'eq.test');
      assert.equal(options.method, undefined);
      assert.equal(options.headers.apikey, 'sb_secret_fixture');
      return new Response(JSON.stringify(calls === 1 ? [row] : [row, row]));
    },
  );
  assert.deepEqual(await store.findBound(owner, intent), row);
  await assert.rejects(store.findBound(owner, intent));
  await assert.rejects(store.findBound('wrong', intent));
  assert.equal(calls, 2);
});

test('unresolved expired reservation prevents provider creation, while bound session replay uses GET', async () => {
  const expired = fixture();
  expired.deps.store.reserve = async () => ({
    stripe_session_id: null,
    created_at: '2000-01-01T00:00:00Z',
  });
  await assert.rejects(createSandboxOnrampSession(expired.deps, input), /expired/);
  assert.deepEqual(expired.calls, []);
  const { deps, calls } = observation('initialized');
  deps.store.reserve = async () => ({
    stripe_session_id: 'cos_test',
    created_at: '2000-01-01T00:00:00Z',
  });
  const result = await createSandboxOnrampSession(deps, input);
  assert.equal(result.sessionId, 'cos_test');
  assert.deepEqual(calls, ['provider-read', 'bind']);
});

test('observation denies disclosure after consent revocation or route change', async () => {
  const revoked = observation('fulfillment_complete');
  const receipt = await revoked.deps.consent.find(owner, intent);
  revoked.deps.consent.find = async () => (revoked.calls.includes('provider-read') ? null : receipt);
  await assert.rejects(observeSandboxOnrampSession(revoked.deps, input), /consent/);
  assert.deepEqual(revoked.calls, ['provider-read']);
  const changed = observation('fulfillment_complete');
  const current = await changed.deps.repository.getDepositRoute(owner, intent);
  let reads = 0;
  changed.deps.repository.getDepositRoute = async () =>
    ++reads === 1 ? current : { ...current, depositAddress: '0x' + '34'.repeat(20) };
  await assert.rejects(observeSandboxOnrampSession(changed.deps, input), /route changed/);
});

test('revocation after reservation denies provider creation and resumption', async () => {
  for (const existing of [null, 'cos_test']) {
    const { deps, calls } = existing ? observation('requires_payment') : fixture();
    const receipt = await deps.consent.find(owner, intent);
    let revoked = false;
    deps.consent.find = async () => (revoked ? null : receipt);
    deps.store.reserve = async () => {
      calls.push('reserve');
      revoked = true;
      return { stripe_session_id: existing, created_at: new Date().toISOString() };
    };
    await assert.rejects(createSandboxOnrampSession(deps, input), /consent or eligibility/);
    assert.deepEqual(calls, ['reserve']);
  }
});

test('revocation during bound session lookup denies the provider read', async () => {
  const { deps, calls } = observation('fulfillment_complete');
  const receipt = await deps.consent.find(owner, intent);
  const binding = await deps.store.findBound(owner, intent);
  let revoked = false;
  deps.consent.find = async () => (revoked ? null : receipt);
  deps.store.findBound = async () => {
    revoked = true;
    return binding;
  };
  await assert.rejects(observeSandboxOnrampSession(deps, input), /consent or eligibility/);
  assert.deepEqual(calls, []);
});

for (const mode of ['create', 'observe']) {
  test(`${mode} snapshots the TEST credential and principal before awaiting dependencies`, async () => {
    const { deps, calls } = mode === 'create' ? fixture() : observation('fulfillment_complete');
    const requested = { ...input };
    const request = deps.request;
    const seen = [];
    deps.request = async (url, options) => {
      seen.push(options.headers.authorization);
      assert.equal(options.headers.authorization, 'Bearer sk_test_fixture');
      if (mode === 'create')
        assert.equal(options.headers['idempotency-key'], `nxn-onramp-test-${intent}`);
      return request(url, options);
    };
    const mutate = () => {
      requested.ownerId = other;
      requested.fundingIntentId = other;
      deps.stripeTestKey = 'sk_live_fixture';
      deps.request = async () => assert.fail('replacement transport used');
    };
    const originalFind = deps.consent.find;
    deps.consent.find = async (o, i) => {
      assert.deepEqual([o, i], [owner, intent]);
      return originalFind(o, i);
    };
    if (mode === 'create') {
      const reserve = deps.store.reserve;
      const bind = deps.store.bind;
      deps.store.reserve = async (...args) => {
        assert.deepEqual(args, [owner, intent, addr]);
        const result = await reserve(...args);
        mutate();
        return result;
      };
      deps.store.bind = async (...args) => {
        assert.deepEqual(args, [owner, intent, 'cos_test']);
        return bind(...args);
      };
    } else {
      const findBound = deps.store.findBound;
      deps.store.findBound = async (...args) => {
        assert.deepEqual(args, [owner, intent]);
        const result = await findBound(...args);
        mutate();
        return result;
      };
    }
    const run = mode === 'create' ? createSandboxOnrampSession : observeSandboxOnrampSession;
    const result = await run(deps, requested);
    assert.equal(result.sessionId, 'cos_test');
    assert.deepEqual(seen, ['Bearer sk_test_fixture']);
    assert.deepEqual(calls, mode === 'create' ? ['reserve', 'provider', 'bind'] : ['provider-read']);
  });
}

test('observation denies disclosure if consent is revoked during final route verification', async () => {
  const { deps, calls } = observation('fulfillment_complete');
  const receipt = await deps.consent.find(owner, intent);
  const current = await deps.repository.getDepositRoute(owner, intent);
  let reads = 0;
  let revoked = false;
  deps.consent.find = async () => (revoked ? null : receipt);
  deps.repository.getDepositRoute = async () => {
    if (++reads === 2) revoked = true;
    return current;
  };
  await assert.rejects(observeSandboxOnrampSession(deps, input), /consent or eligibility/);
  assert.deepEqual(calls, ['provider-read']);
});

test('route replaced after binding denies secret disclosure and leaves the binding for recovery', async () => {
  const { deps, calls } = fixture();
  const current = await deps.repository.getDepositRoute(owner, intent);
  deps.repository.getDepositRoute = async () =>
    calls.includes('bind')
      ? { ...current, depositAddress: '0x' + '34'.repeat(20) }
      : current;
  await assert.rejects(createSandboxOnrampSession(deps, input), /route changed/);
  assert.deepEqual(calls, ['reserve', 'provider', 'bind']);
});

test('observation pins the validated session ID across later consent reads', async () => {
  const { deps, calls } = observation('fulfillment_complete');
  const receipt = await deps.consent.find(owner, intent);
  const binding = await deps.store.findBound(owner, intent);
  let lookedUp = false;
  deps.store.findBound = async () => {
    lookedUp = true;
    return binding;
  };
  deps.consent.find = async () => {
    if (lookedUp) binding.stripe_session_id = 'cos_replaced';
    return receipt;
  };
  const result = await observeSandboxOnrampSession(deps, input);
  assert.equal(result.sessionId, 'cos_test');
  assert.deepEqual(calls, ['provider-read']);
});
