// Run only on a disposable local PostgreSQL 17 cluster as postgres.
import {
  treasuryOnlyBefore as preflightSql,
  treasuryOnlyAfter as releaseSql,
} from '../../../scripts/treasury-release-check.mjs';
import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
const run = promisify(execFile);
const database = 'treasury_' + randomUUID().replaceAll('-', '');
const psql = (...args) => run('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', database, ...args]);
const sql = async (statement) => (await psql('-c', statement)).stdout.trim();
const actor = '55555555-5555-4555-8555-555555555555';
const subject = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const address = '0x' + '1'.repeat(40);
const base = {
  p_actor_id: actor,
  p_request_id: 'request-1',
  p_idempotency_key: 'create-command',
  p_request_digest: 'a'.repeat(64),
  p_environment: 'test',
};
const stage = (op, args) =>
  sql(
    `set role service_role; select public.stage_treasury_command('${op}','${JSON.stringify(args).replaceAll("'", "''")}');`,
  );
const execute = (ticket, aal = 'aal2', sub = subject) =>
  sql(
    `set role authenticated; set request.jwt.claim.sub='${sub}'; set request.jwt.claims='{"aal":"${aal}"}'; select public.execute_treasury_command('${ticket}');`,
  ).then(JSON.parse);
const consume = 'consume_treasury_destination_challenge';
test('Treasury command grants, identity, evidence, concurrent consumption and inactive settlement boundary', async (t) => {
  assert.ok(
    process.env.PGHOST?.startsWith('/') || ['localhost', '127.0.0.1'].includes(process.env.PGHOST),
  );
  await run('createdb', [database]);
  t.after(() => run('dropdb', [database]));
  await psql('-f', fileURLToPath(new URL('./fixture.sql', import.meta.url)));
  const check = await readFile(
    new URL('../../checks/treasury-cutover.sql', import.meta.url),
    'utf8',
  );
  const migrations = new URL('../../migrations/', import.meta.url);
  const names = (await readdir(migrations)).filter((name) => name.endsWith('.sql'));
  const webhook = await readFile(
    new URL('20261206120000_fenced_provider_webhooks_and_nxn_membership.sql', migrations),
    'utf8',
  );
  await sql(`create schema supabase_migrations;
    create table supabase_migrations.schema_migrations(version text primary key, statements text[]);
    insert into supabase_migrations.schema_migrations(version)
    select unnest(array['${names.map((name) => name.slice(0, 14)).join("','")}']);
  `);
  await assert.rejects(sql(releaseSql), /Historical webhook migration mismatch/);
  await sql(`update supabase_migrations.schema_migrations
    set statements = array_fill('unreviewed'::text, array[45]) where version = '20261206120000'`);
  await assert.rejects(sql(releaseSql), /Historical webhook migration mismatch/);
  await sql(`update supabase_migrations.schema_migrations
    set statements = array['${webhook.replaceAll("'", "''")}'] where version = '20261206120000'`);
  await sql("delete from supabase_migrations.schema_migrations where version in ('20261223043639','20261228160000')");
  await sql(preflightSql);
  // A second database session holds a writer lock without modifying any row.
  const writer = sql(
    'begin; lock public.treasury_destinations in row exclusive mode; select pg_sleep(4); rollback;',
  );
  try {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (
        await sql(`select 1 from pg_locks where relation = 'public.treasury_destinations'::regclass
        and mode = 'RowExclusiveLock' and granted and database =
        (select oid from pg_database where datname = current_database())`)
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await assert.rejects(sql(preflightSql), /Concurrent Treasury lock/);
  } finally {
    await writer;
  }
  await sql(preflightSql);
  await psql(
    '-f',
    fileURLToPath(
      new URL('../../migrations/20261223043639_treasury_server_authority.sql', import.meta.url),
    ),
  );
  await assert.rejects(sql(preflightSql), /Unexpected partial Treasury cutover/);
  await sql("insert into supabase_migrations.schema_migrations(version) values ('20261223043639')");
  await assert.rejects(sql(releaseSql), /Migration version mismatch/);
  await sql("insert into supabase_migrations.schema_migrations(version) values ('20261228160000')");
  for (const version of ['20261223043639', '20261228160000']) {
    await assert.rejects(sql(releaseSql), /Forward migration statement mismatch/);
    const source = await readFile(new URL(names.find((name) => name.startsWith(version)), migrations), 'utf8');
    await sql(`update supabase_migrations.schema_migrations
      set statements = array['${source.replaceAll("'", "''")}'] where version = '${version}'`);
  }
  await sql(releaseSql);
  await assert.rejects(
    sql(`begin;
      create role treasury_test_owner nologin;
      alter table public.treasury_command_tickets owner to treasury_test_owner;
      alter function public.stage_treasury_command(text,jsonb) owner to treasury_test_owner;
      ${check} rollback;`),
    /Treasury ticket owner drift/,
  );
  await assert.rejects(
    sql(`begin;
      create role treasury_test_owner nologin;
      alter function public.stage_treasury_command(text,jsonb) owner to treasury_test_owner;
      ${check} rollback;`),
    /Treasury definition drift for stage_treasury_command/,
  );
  await assert.rejects(
    sql(`begin;
      insert into public.treasury_command_tickets(operation, arguments) values ('test','{}');
      ${check} rollback;`),
    /Outstanding Treasury tickets/,
  );
  const ticketWriter = sql(
    'begin; lock public.treasury_command_tickets in row exclusive mode; select pg_sleep(4); rollback;',
  );
  try {
    for (let attempt = 0; attempt < 30; attempt++) {
      if (
        await sql(`select 1 from pg_locks where relation = 'public.treasury_command_tickets'::regclass
        and mode = 'RowExclusiveLock' and granted and database =
        (select oid from pg_database where datname = current_database())`)
      )
        break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await assert.rejects(sql(releaseSql), /Concurrent Treasury ticket lock/);
  } finally {
    await ticketWriter;
  }
  // Change only the body, preserving owner, configuration, grants and version.
  await assert.rejects(
    sql(`begin;
      create or replace function public.stage_treasury_command(p_operation text, p_arguments jsonb)
        returns uuid language plpgsql security definer set search_path = pg_catalog, pg_temp
        as $$ begin return null; end $$;
      ${check} rollback;`),
    /Treasury definition drift for stage_treasury_command/,
  );
  for (const table of [
    'treasury_destinations',
    'treasury_destination_challenges',
    'treasury_destination_events',
  ]) {
    for (const change of [
      'grant select on public.' + table + ' to authenticated',
      'grant update on public.' + table + ' to service_role',
      'grant select (id) on public.' + table + ' to anon',
      'alter table public.' + table + ' disable row level security',
    ]) {
      await assert.rejects(sql(`begin; ${change}; ${check} rollback;`), /Treasury table drift/);
    }
  }
  await sql("delete from supabase_migrations.schema_migrations where version = '20261223043639'");
  await assert.rejects(sql(releaseSql), /Migration version mismatch/);
  for (const drift of [
    'alter function public.stage_treasury_command(text,jsonb) stable',
    'alter function public.execute_treasury_command(uuid) security invoker',
    'grant execute on function public.stage_treasury_command(text,jsonb) to public',
    'revoke execute on function public.execute_treasury_command(uuid) from authenticated',
    'grant select (arguments) on public.treasury_command_tickets to service_role',
    'alter table public.treasury_command_tickets disable row level security',
  ]) {
    await assert.rejects(
      sql(`begin; ${drift}; ${check} rollback;`),
      /Treasury definition drift|Unexpected Treasury authority|Direct ticket access|Ticket RLS disabled/,
    );
  }
  await sql(
    `update identity_provider_subjects set provider_subject='${subject}' where principal_id='${actor}'`,
  );
  assert.equal(
    await sql(
      `select count(*) from pg_proc where proname in ('create_treasury_destination_candidate','issue_treasury_destination_challenge','${consume}','transition_treasury_destination','record_treasury_destination_verification_failure') and not has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('service_role',oid,'execute')`,
    ),
    '5',
  );
  await assert.rejects(
    sql(
      `set role authenticated; select public.${consume}(null,null,null,null,null,null,null,null,null,null)`,
    ),
    /permission denied/,
  );
  await assert.rejects(
    sql(
      "set role authenticated; select stage_treasury_command('consume_treasury_destination_challenge','{}')",
    ),
    /permission denied/,
  );
  await assert.rejects(
    sql('set role authenticated; select * from treasury_command_tickets'),
    /permission denied/,
  );
  await assert.rejects(execute(randomUUID()), /no rows/);
  for (const table of [
    'treasury_destinations',
    'treasury_destination_challenges',
    'treasury_destination_events',
    'treasury_command_tickets',
  ]) {
    assert.equal(
      await sql(`select relrowsecurity and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      and not has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      and not has_table_privilege('service_role',oid,'INSERT,UPDATE,DELETE,TRUNCATE')
      from pg_class where oid='public.${table}'::regclass`),
      't',
    );
  }
  const expiredTicket = await stage('create_treasury_destination_candidate', base);
  await sql("update treasury_command_tickets set expires_at=clock_timestamp()-interval '1 second'");
  await assert.rejects(execute(expiredTicket), /no rows/);
  await assert.rejects(
    sql(`set role service_role; select execute_treasury_command('${expiredTicket}')`),
    /permission denied/,
  );
  const ticket = await stage('create_treasury_destination_candidate', {
    ...base,
    p_asset: 'ETH',
    p_network: 'BASE',
    p_network_identifier: 'eip155:84532',
    p_address: address,
    p_normalized_address: address,
    p_address_format: 'evm',
  });
  await assert.rejects(execute(ticket, 'aal1'), /multi-factor/);
  await assert.rejects(execute(ticket, 'aal2', actor), /authenticated principal/);
  for (const [table, key, field, denied, allowed, reason] of [
    [
      'identity_provider_subjects',
      'principal_id',
      'status',
      'REVOKED',
      'ACTIVE',
      /authenticated principal/,
    ],
    ['identity_principals', 'id', 'status', 'SUSPENDED', 'ACTIVE', /authenticated principal/],
    ['profiles', 'id', 'compliance_status', 'suspended', 'active', /inactive/],
    ['user_roles', 'user_id', 'role', 'user', 'super_admin', /requires super_admin/],
  ]) {
    const change = (value) =>
      sql(`update ${table} set ${field}='${value}' where ${key}='${actor}'`);
    await change(denied);
    await assert.rejects(execute(ticket), reason);
    await change(allowed);
  }
  const dest = await execute(ticket);
  await assert.rejects(execute(ticket), /no rows/);
  const args = { ...base, p_destination_id: dest.id, p_idempotency_key: 'issue-command' };
  const challenge = await execute(await stage('issue_treasury_destination_challenge', args));
  for (const value of [
    actor,
    dest.id,
    challenge.id,
    challenge.nonce,
    'eip155:84532',
    new Date(challenge.expires_at).toISOString(),
  ])
    assert.ok(challenge.message.includes(value));
  const proof = {
    ...args,
    p_challenge_id: challenge.id,
    p_expires_at: challenge.expires_at,
    p_nonce_digest: challenge.nonce_digest,
    p_message_digest: challenge.message_digest,
    p_verification_method: 'EIP_191_PERSONAL_SIGN',
    p_evidence_digest: 'b'.repeat(64),
    p_idempotency_key: 'verify-command',
  };
  for (const invalid of [
    { p_nonce_digest: 'c'.repeat(64) },
    { p_message_digest: 'd'.repeat(64) },
    { p_expires_at: '2020-01-01' },
    { p_environment: 'live' },
    { p_verification_method: 'ED25519_MESSAGE' },
    { p_evidence_digest: 'forged' },
  ]) {
    await assert.rejects(
      execute(await stage(consume, { ...proof, ...invalid })),
      /binding mismatch|environment mismatch|invalid ownership/,
    );
  }
  const failed = await stage('record_treasury_destination_verification_failure', {
    ...proof,
    p_idempotency_key: 'failed-command',
    p_failure_code: 'invalid_signature',
  });
  assert.equal((await execute(failed)).verification_attempts, 1);
  const snapshot = () =>
    sql(`select jsonb_build_array(
    (select to_jsonb(c) from treasury_destination_challenges c),
    (select to_jsonb(d) from treasury_destinations d),
    (select count(*) from treasury_destination_events))`);
  const retime = async (issued, expires) => {
    await sql(`update treasury_destination_challenges set issued_at=${issued},expires_at=${expires};
      update treasury_destination_challenges c set message=treasury_ownership_message(d,c.created_by,c.id,c.nonce,c.issued_at,c.expires_at)
      from treasury_destinations d where d.id=c.treasury_destination_id;
      update treasury_destination_challenges set message_digest=encode(extensions.digest(convert_to(message,'UTF8'),'sha256'),'hex');`);
  };
  await retime("now()-interval '6 minutes'", "now()-interval '1 minute'");
  const expired = JSON.parse(
    await sql('select to_jsonb(c) from treasury_destination_challenges c'),
  );
  const before = await snapshot();
  await assert.rejects(
    execute(
      await stage(consume, {
        ...proof,
        p_expires_at: expired.expires_at,
        p_message_digest: expired.message_digest,
      }),
    ),
    /expired/,
  );
  assert.equal(await snapshot(), before);
  await retime(`'${challenge.issued_at}'`, `'${challenge.expires_at}'`);
  const commands = [proof, { ...proof, p_idempotency_key: 'second-command' }];
  const tickets = await Promise.all(commands.map((c) => stage(consume, c)));
  const results = await Promise.allSettled(tickets.map((id) => execute(id)));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(results));
  assert.match(
    results.find((r) => r.status === 'rejected').reason.message,
    /treasury_challenge_consumed/,
  );
  const winner = commands[results.findIndex((r) => r.status === 'fulfilled')];
  const retry = await execute(await stage(consume, winner));
  assert.equal(retry.verification_state, 'verified');
  assert.equal(retry.status, 'inactive');
  await assert.rejects(
    execute(await stage(consume, { ...winner, p_evidence_digest: 'd'.repeat(64) })),
    /idempotency conflict/,
  );
  assert.equal(
    await sql(
      "select count(*) from treasury_destination_events where operation='destination.verification_succeeded'",
    ),
    '1',
  );
  assert.equal(
    await sql(
      'select verification_attempts from treasury_destination_challenges where consumed_at is not null',
    ),
    '2',
  );
  await assert.rejects(
    execute(
      await stage('transition_treasury_destination', {
        ...args,
        p_operation: 'activate',
        p_idempotency_key: 'activate-command',
      }),
    ),
    /readiness unavailable/,
  );
  // Reproduce an already active route solely in the disposable fixture.
  await sql(`update treasury_destinations set status='active',activated_at=now();
    with f as (insert into funding_intents(owner_id,environment,asset,network) values ('${actor}','test','ETH','BASE') returning id)
    insert into deposit_routes(owner_id,funding_intent_id,treasury_destination_id,environment,asset,network,deposit_address,status)
    select '${actor}',id,'${dest.id}','test','ETH','BASE','${address}','active' from f;`);
  for (const [operation, status] of [
    ['suspend', 'suspended'],
    ['retire', 'retired'],
  ]) {
    const changed = await execute(
      await stage('transition_treasury_destination', {
        ...args,
        p_operation: operation,
        p_idempotency_key: operation + '-command',
      }),
    );
    assert.equal(changed.status, status);
    assert.equal(changed.verification_evidence_digest, retry.verification_evidence_digest);
  }
  assert.equal(await sql('select status from deposit_routes'), 'suspended');
  assert.equal(
    await sql(
      'select (select count(*) from ledger_postings)+(select count(*) from settlement_evidence)+(select count(*) from transfer_executions)',
    ),
    '0',
  );
});
