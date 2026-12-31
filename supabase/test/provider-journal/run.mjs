// Disposable local PostgreSQL only. Uses the existing Supabase identity fixture.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const run = promisify(execFile);
const database = 'journal_' + randomUUID().replaceAll('-', '');
const psql = (...args) => run('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', database, ...args]);
const sql = async (statement) => (await psql('-c', statement)).stdout.trim();
const maker = '11111111-1111-4111-8111-111111111111';
const checker = '22222222-2222-4222-8222-222222222222';
const reconciler = '33333333-3333-4333-8333-333333333333';
const op = 'privy.policy.create';
const digest = 'b'.repeat(64);
const id = 'provider-command-0001';
const fence = randomUUID();
const actor = (who, aal = 'aal2') =>
  `set role authenticated; set request.jwt.claim.sub='${who}'; set request.jwt.claims='{"aal":"${aal}"}';`;
const approve = (request = id) =>
  `select provider_governance.approve('${request}','development','${op}','${maker}','${digest}',clock_timestamp()+interval '5 minutes');`;
const record = (outcome, token = fence, request = id) =>
  `set role service_role; select public.provider_management_record('${request}','development','${op}','${maker}','${digest}','${token}','${outcome}');`;
test('one durable claim, independent approval, immutable uncertainty and fenced reconciliation', async (t) => {
  assert.ok(
    process.env.PGHOST?.startsWith('/') || ['localhost', '127.0.0.1'].includes(process.env.PGHOST),
  );
  await run('createdb', [database]);
  t.after(() => run('dropdb', [database]));
  for (const file of [
    '../legacy-browser-authority/fixture.sql',
    '../../../docs/financial/provider-journal-candidate.sql',
  ])
    await psql('-f', fileURLToPath(new URL(file, import.meta.url)));
  for (const role of ['anon', 'authenticated', 'service_role']) {
    await assert.rejects(sql(`set role ${role}; ${approve()}`), /permission denied/);
    await assert.rejects(
      sql(`set role ${role}; delete from provider_governance.events`),
      /permission denied/,
    );
    if (role !== 'service_role')
      await assert.rejects(
        sql(record('claimed').replace('service_role', role)),
        /permission denied/,
      );
  }
  // Test-only access to simulate a separate governed approval channel.
  await sql(`insert into provider_governance.scope(environment) values('development');
    insert into provider_governance.operators values
    ('${maker}','${op}','execute'),('${maker}','${op}','approve'),('${checker}','${op}','approve'),
    ('${checker}','${op}','reconcile'),('${reconciler}','${op}','reconcile');
    grant usage on schema provider_governance to authenticated;
    grant execute on function provider_governance.approve(text,text,text,uuid,text,timestamptz),
      provider_governance.reconcile(text,uuid,text,text) to authenticated;`);
  for (const auth of [actor(maker), actor(checker, 'aal1'), actor(reconciler)])
    await assert.rejects(sql(auth + approve()), /Independent approval/);
  await sql(actor(checker) + approve());
  await assert.rejects(sql(actor(checker) + approve()), /duplicate key/);
  const claim = record('claimed');
  for (const mismatch of [
    claim.replace(digest, 'a'.repeat(64)),
    claim.replace(op, 'alchemy.webhook.configure'),
    claim.replace('development', 'production'),
    claim.replace(maker, checker),
    record('succeeded'),
  ])
    assert.equal(await sql(mismatch), 'f');
  const tokens = Array.from({ length: 6 }, () => randomUUID());
  const results = await Promise.all(tokens.map((token) => sql(record('claimed', token))));
  assert.equal(results.filter((x) => x === 't').length, 1);
  const winner = tokens[results.indexOf('t')];
  assert.equal(await sql(record('succeeded', fence)), 'f');
  assert.equal(await sql(record('uncertain', winner)), 't');
  assert.equal(await sql(record('succeeded', winner)), 'f');
  const resolve = `select provider_governance.reconcile('${id}','${winner}','applied','${'c'.repeat(64)}');`;
  await assert.rejects(sql(actor(checker) + resolve), /Independent reconciliation/);
  await assert.rejects(
    sql(actor(reconciler) + resolve.replace(winner, fence)),
    /Independent reconciliation/,
  );
  await sql(actor(reconciler) + resolve);
  assert.equal(await sql(claim), 'f');
  assert.equal(
    await sql(`select string_agg(outcome,',' order by step) from provider_governance.events`),
    'claimed,uncertain,applied',
  );
  for (const completed of [true, false]) {
    const request = id + (completed ? 'success' : 'lost');
    await sql(actor(checker) + approve(request));
    assert.equal(await sql(record('claimed', fence, request)), 't');
    const resolution = actor(reconciler) + resolve.replace(id, request).replace(winner, fence);
    if (completed) {
      assert.equal(await sql(record('succeeded', fence, request)), 't');
      await assert.rejects(sql(resolution), /Independent reconciliation/);
    } else {
      await sql(resolution);
      assert.equal(await sql(record('succeeded', fence, request)), 'f');
    }
    assert.equal(await sql(record('claimed', randomUUID(), request)), 'f');
  }
  const stale = id + 'stale';
  await sql(actor(checker) + approve(stale).replace('5 minutes', '50 milliseconds'));
  await sql('select pg_sleep(0.1)');
  assert.equal(await sql(record('claimed', fence, stale)), 'f');
  const next = id + 'next';
  await sql(actor(checker) + approve(next));
  await sql(
    `delete from provider_governance.operators where principal='${checker}' and duty='approve'`,
  );
  assert.equal(await sql(record('claimed', fence, next)), 'f');
});
