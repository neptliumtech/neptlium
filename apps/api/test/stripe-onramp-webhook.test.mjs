import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { loadConfig } from '../dist/config.js';
import { executeStripeOnrampWebhook } from '../dist/stripe-onramp-webhook.js';

const now = new Date('2026-12-16T06:00:00Z');
const timestamp = Math.floor(now.getTime() / 1000);
const secret = 'whsec_fixture_onramp';
const base = {
  NODE_ENV: 'test',
  SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture',
  STRIPE_ONRAMP_WEBHOOK_SECRET: secret,
  ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'true',
};
function request(overrides = {}, sessionOverrides = {}, signer = secret, time = timestamp) {
  const payload = {
    id: 'evt_fixture',
    type: 'crypto.onramp_session.updated',
    livemode: false,
    created: timestamp,
    data: {
      object: {
        id: 'cos_fixture',
        object: 'crypto.onramp_session',
        livemode: false,
        status: 'fulfillment_complete',
        client_secret: 'sensitive_fixture',
        kyc_details: { email: 'private@example.test' },
        transaction_details: { wallet_address: 'private-wallet-fixture' },
        ...sessionOverrides,
      },
    },
    ...overrides,
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const signature = createHmac('sha256', signer)
    .update(Buffer.concat([Buffer.from(time + '.'), rawBody]))
    .digest('hex');
  return {
    method: 'POST',
    headers: { 'stripe-signature': 't=' + time + ',v1=' + signature },
    rawBody,
  };
}
const denyFetch = async () => assert.fail('Must not persist invalid evidence');
const invoke = (req, extra = {}, fetch = denyFetch) =>
  executeStripeOnrampWebhook(req, {
    config: loadConfig({ ...base, ...extra }),
    now: () => now,
    fetch,
  });

test('accepts only redacted event pointer, records durable receipt, never makes ledger write', async () => {
  const result = await invoke(request(), {}, async (url, options) => {
    assert.equal(url.pathname, '/rest/v1/rpc/record_stripe_onramp_test_event');
    assert.equal(options.headers.apikey, 'sb_secret_fixture');
    const body = JSON.parse(options.body);
    assert.deepEqual(Object.keys(body).sort(), [
      'p_event_created',
      'p_event_id',
      'p_payload_digest',
      'p_session_id',
      'p_status',
    ]);
    assert.equal(body.p_status, 'fulfillment_complete');
    assert.equal(body.p_session_id, 'cos_fixture');
    assert.match(body.p_payload_digest, /^[a-f0-9]{64}$/);
    assert.ok(!options.body.includes('sensitive_fixture'));
    return Response.json('inserted');
  });
  assert.equal(result.statusCode, 202);
  assert.deepEqual(JSON.parse(result.body), { received: true, duplicate: false });
});
test('duplicate receipt is acknowledged only by durable RPC response', async () => {
  assert.equal(
    (await invoke(request(), {}, async () => Response.json('duplicate'))).statusCode,
    200,
  );
  for (const response of [
    Response.json('unknown'),
    new Response('', { status: 409 }),
    new Response('', { status: 500 }),
  ])
    assert.equal((await invoke(request(), {}, async () => response)).statusCode, 503);
});
test('disabled, production, conflicting signing secret, wrong database and missing secret fail closed', async () => {
  for (const config of [
    { ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'false' },
    { NODE_ENV: 'production' },
    { SUPABASE_URL: 'https://production.example.test' },
    { STRIPE_WEBHOOK_SECRET: secret },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: '' },
  ])
    assert.equal((await invoke(request(), config)).statusCode, 503);
});
test('signature, age, event type, mode, status and session identity enforced', async () => {
  assert.equal((await invoke(request({}, {}, 'wrong'))).statusCode, 401);
  assert.equal((await invoke(request({}, {}, secret, timestamp - 301))).statusCode, 401);
  assert.equal((await invoke(request({ livemode: true }))).statusCode, 403);
  for (const req of [
    request({ type: 'invoice.paid' }),
    request({}, { livemode: true }),
    request({}, { status: 'unknown' }),
    request({}, { id: 'not_a_session' }),
    request({}, { object: 'payment_intent' }),
  ])
    assert.equal((await invoke(req)).statusCode, 422);
});
test('oversize and non-POST requests rejected before credentials or storage', async () => {
  assert.equal((await invoke({ ...request(), method: 'GET' })).statusCode, 405);
  assert.equal((await invoke({ ...request(), rawBody: Buffer.alloc(1_048_577) })).statusCode, 413);
});
test('migration grants service-role narrow append and read, denies browsers, preserves exact replay handling', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      'create role anon; create role authenticated; create role service_role bypassrls;',
    );
    await db.exec(
      await readFile(
        new URL(
          '../../../supabase/migrations/20261216140000_stripe_onramp_test_event_inbox.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const args = ['evt_fixture', 'cos_fixture', 'fulfillment_complete', timestamp, 'a'.repeat(64)];
    const call = 'select public.record_stripe_onramp_test_event($1,$2,$3,$4,$5) as result';
    await db.exec('set role service_role');
    assert.equal((await db.query(call, args)).rows[0].result, 'inserted');
    assert.equal((await db.query(call, args)).rows[0].result, 'duplicate');
    await assert.rejects(
      db.query(call, [...args.slice(0, 4), 'b'.repeat(64)]),
      /identity conflict/,
    );
    await assert.rejects(
      db.exec("update public.stripe_onramp_test_event_inbox set provider_status='rejected'"),
      /permission denied/,
    );
    assert.equal(
      (await db.query('select count(*)::int as count from public.stripe_onramp_test_event_inbox'))
        .rows[0].count,
      1,
    );
    await db.exec('reset role; set role authenticated');
    await assert.rejects(db.query(call, args), /permission denied/);
    await assert.rejects(
      db.query('select * from public.stripe_onramp_test_event_inbox'),
      /permission denied/,
    );
    await db.exec('reset role; set role anon');
    await assert.rejects(db.query(call, args), /permission denied/);
  } finally {
    await db.close();
  }
});
