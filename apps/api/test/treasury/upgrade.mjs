// Disposable local PostgreSQL and PostgREST only. No hosted Auth or gateway.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, randomBytes, createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { SupabaseTreasuryDestinationRepository } from '../../dist/treasury-destination-repository.js';
import { executeAdminHttp } from '../../dist/admin-http.js';
import { loadConfig } from '../../dist/config.js';
import { sha256 } from '../../dist/treasury-destination-domain.js';

const run = promisify(execFile);
const db = 'upgrade_' + randomUUID().replaceAll('-', '');
const psql = async (...args) =>
  (await run('psql', ['-XqAt', '-v', 'ON_ERROR_STOP=1', '-d', db, ...args])).stdout.trim();
const sql = (statement) => psql('-c', statement);
const actor = '55555555-5555-4555-8555-555555555555';
const secret = randomBytes(48).toString('hex');
function token(role) {
  const encode = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const content =
    encode({ alg: 'HS256', typ: 'JWT' }) +
    '.' +
    encode({ role, sub: actor, aal: 'aal2', exp: Math.floor(Date.now() / 1000) + 300 });
  return content + '.' + createHmac('sha256', secret).update(content).digest('base64url');
}
test('Upgrade from JWT-only commands through PostgREST with real EVM proof', async (t) => {
  assert.match(process.env.PGHOST, /^\/[a-zA-Z0-9/_-]+$/);
  await run('createdb', [db]);
  let server;
  t.after(async () => {
    if (server?.exitCode === null && !server.signalCode) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    await run('dropdb', [db]);
  });
  const load = (file) =>
    psql('-f', fileURLToPath(new URL('../../../../supabase/' + file, import.meta.url)));
  await load('test/treasury-authority/fixture.sql');
  await sql(
    `create or replace function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;`,
  );
  const signer = privateKeyToAccount(generatePrivateKey());
  const jwt = token('authenticated');
  const treasuryRepository = new SupabaseTreasuryDestinationRepository(
    'http://127.0.0.1:38173',
    token('service_role'),
    (url, init) => fetch(url.replace('/rest/v1/', '/'), init),
  );
  const base = {
    __accessToken: jwt,
    p_actor_id: actor,
    p_request_id: 'test',
    p_idempotency_key: 'create-legacy',
    p_request_digest: 'a'.repeat(64),
    p_environment: 'test',
  };
  const create = {
    ...base,
    p_asset: 'ETH',
    p_network: 'BASE',
    p_network_identifier: 'eip155:84532',
    p_address: signer.address,
    p_normalized_address: signer.address.toLowerCase(),
    p_address_format: 'evm',
  };
  const start = async () => {
    server = spawn('postgrest', [], {
      env: {
        PATH: process.env.PATH,
        PGRST_DB_URI: `postgresql://postgres@/${db}?host=${process.env.PGHOST}`,
        PGRST_DB_ANON_ROLE: 'anon',
        PGRST_JWT_SECRET: secret,
        PGRST_SERVER_HOST: '127.0.0.1',
        PGRST_SERVER_PORT: '38173',
      },
      stdio: 'ignore',
    });
    for (let i = 0; i < 60; i++) {
      await delay(100);
      assert.equal(server.exitCode, null);
      if (
        await fetch('http://127.0.0.1:38173/')
          .then((r) => r.ok)
          .catch(() => false)
      )
        return;
    }
    assert.fail('local PostgREST failed to start');
  };
  await start();
  await assert.rejects(treasuryRepository.create(create), /could not be staged/);
  const legacy = async (name, args) =>
    fetch('http://127.0.0.1:38173/rpc/' + name, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + jwt, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
  const { __accessToken, ...body } = create;
  assert.equal(__accessToken, jwt);
  const old = await (await legacy('create_treasury_destination_candidate', body)).json();
  assert.ok(old.id);
  const issue = {
    p_destination_id: old.id,
    p_actor_id: actor,
    p_request_id: 'issue',
    p_request_digest: 'a'.repeat(64),
    p_idempotency_key: 'legacy-issue',
  };
  const challenge = await (await legacy('issue_treasury_destination_challenge', issue)).json();
  const signature = await signer.signMessage({ message: challenge.message });
  const proof = {
    ...issue,
    p_idempotency_key: 'legacy-proof',
    p_challenge_id: challenge.id,
    p_nonce_digest: challenge.nonce_digest,
    p_message_digest: challenge.message_digest,
    p_evidence_digest: sha256(signature),
    p_verification_method: 'EIP_191_PERSONAL_SIGN',
    p_request_digest: sha256(
      JSON.stringify([
        old.id,
        challenge.id,
        challenge.message_digest,
        challenge.nonce_digest,
        sha256(signature),
      ]),
    ),
  };
  assert.equal((await legacy('consume_treasury_destination_challenge', proof)).status, 200);
  const pending = await (
    await legacy('create_treasury_destination_candidate', {
      ...body,
      p_idempotency_key: 'pending-candidate',
      p_network: 'POLYGON',
      p_network_identifier: 'eip155:137',
    })
  ).json();
  const obsolete = await (
    await legacy('issue_treasury_destination_challenge', {
      ...issue,
      p_destination_id: pending.id,
      p_idempotency_key: 'pending-issue',
    })
  ).json();
  const exited = once(server, 'exit');
  server.kill();
  await exited;
  await load('migrations/20261223043639_treasury_server_authority.sql');
  await start();
  assert.equal((await legacy('consume_treasury_destination_challenge', proof)).status, 403);
  await assert.rejects(
    treasuryRepository.issueChallenge({ ...base, ...issue }),
    (e) => e.code === 'treasury_challenge_reissue_required',
  );
  const config = loadConfig({ NODE_ENV: 'test' });
  const post = async (path, key, payload = {}) =>
    executeAdminHttp(
      config,
      {
        method: 'POST',
        url: '/v1/admin/treasury-destinations/' + path,
        headers: { authorization: 'Bearer ' + jwt, 'idempotency-key': key },
        payload: JSON.stringify(payload),
        clientAddress: '127.0.0.1',
      },
      {
        authenticate: async () => ({ id: actor, assuranceLevel: 'aal2' }),
        repository: { getRole: async () => 'super_admin' },
        treasuryRepository,
      },
    );
  const legacyRetry = await post(
    old.id + '/challenges/' + challenge.id + '/verify',
    'legacy-proof',
    { message: challenge.message, nonce: challenge.nonce, signature },
  );
  assert.equal(JSON.parse(legacyRetry.body).error?.code, 'treasury_legacy_verification_committed');
  for (const signed of [signature, await signer.signMessage({ message: obsolete.message })]) {
    const result = await post(
      pending.id + '/challenges/' + obsolete.id + '/verify',
      'obsolete-proof',
      { message: obsolete.message, nonce: obsolete.nonce, signature: signed },
    );
    assert.equal(JSON.parse(result.body).error?.code, 'treasury_challenge_reissue_required');
  }
  assert.equal(
    await sql(
      `select verification_attempts from treasury_destination_challenges where id='${obsolete.id}'`,
    ),
    '0',
  );
  assert.equal(await sql('select count(*) from treasury_destination_events'), '5');
  const fresh = await treasuryRepository.create({
    ...create,
    p_idempotency_key: 'new-candidate',
    p_network: 'ETHEREUM',
    p_network_identifier: 'eip155:1',
  });
  const response = await post(fresh.id + '/challenges', 'new-issue');
  assert.equal(response.statusCode, 201);
  const { message, nonce, id } = JSON.parse(response.body);
  const path = fresh.id + '/challenges/' + id + '/verify';
  assert.equal(
    (await post(path, 'wrong-signature', { message, nonce, signature })).statusCode,
    400,
  );
  const valid = { message, nonce, signature: await signer.signMessage({ message }) };
  for (let i = 0; i < 2; i++) {
    const verified = await post(i ? path.replace(id, id.toUpperCase()) : path, 'valid-signature', valid);
    assert.equal(verified.statusCode, 200);
    assert.equal(JSON.parse(verified.body).status, 'inactive');
    assert.equal(JSON.parse(verified.body).verification_state, 'verified');
  }
  const conflict = await post(fresh.id + '/challenges', 'already-verified');
  assert.equal(conflict.statusCode, 409);
  assert.equal(JSON.parse(conflict.body).error?.code, 'treasury_challenge_not_applicable');
  assert.equal(
    await sql(
      `select count(*) from treasury_destination_events where treasury_destination_id='${fresh.id}' and operation='destination.verification_succeeded'`,
    ),
    '1',
  );
});
