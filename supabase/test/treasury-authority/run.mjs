// Run only on a disposable local PostgreSQL 17 cluster as postgres.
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
  await sql(
    "update treasury_destination_challenges set issued_at=now()-interval '6 minutes',expires_at=now()-interval '1 minute'",
  );
  const expired = await sql('select expires_at from treasury_destination_challenges');
  await assert.rejects(
    execute(await stage(consume, { ...proof, p_expires_at: expired })),
    /expired/,
  );
  await sql(
    `update treasury_destination_challenges set issued_at='${challenge.issued_at}', expires_at='${challenge.expires_at}'`,
  );
  const commands = [proof, { ...proof, p_idempotency_key: 'second-command' }];
  const tickets = await Promise.all(commands.map((c) => stage(consume, c)));
  const results = await Promise.allSettled(tickets.map((id) => execute(id)));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1, JSON.stringify(results));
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
});
