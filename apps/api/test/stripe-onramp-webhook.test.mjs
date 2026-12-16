import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, createHmac } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { loadConfig } from '../dist/config.js';
import {
  createStripeOnrampServerlessHandler,
  executeStripeOnrampWebhook,
} from '../dist/stripe-onramp-webhook.js';

const now = new Date('2026-12-16T06:00:00Z');
const timestamp = Math.floor(now.getTime() / 1000);
const secret = 'whsec_fixture_onramp';
const base = {
  NODE_ENV: 'test',
  SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture',
  STRIPE_ONRAMP_WEBHOOK_SECRET: secret,
  STRIPE_WEBHOOK_ENVIRONMENT: 'test',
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
const invoke = (req, extra = {}, fetch = async () => Response.json('unexpected')) =>
  executeStripeOnrampWebhook(req, {
    config: loadConfig({ ...base, ...extra }),
    now: () => now,
    fetch,
  });

async function assertDenied(req, extra, expectedStatus) {
  let storageCalls = 0;
  const result = await invoke(req, extra, async () => {
    storageCalls++;
    return Response.json('inserted');
  });
  assert.equal(storageCalls, 0, 'Denial must happen before any storage request');
  assert.equal(result.statusCode, expectedStatus);
}

test('raw serverless adapter preserves signed bytes across stream chunks and rejects tampering', async () => {
  const rawBody = Buffer.from(JSON.stringify(JSON.parse(request().rawBody), null, 2) + '\n');
  const signature = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(timestamp + '.'), rawBody]))
    .digest('hex');
  const stored = [];
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    now: () => now,
    fetch: async (url, options) => {
      stored.push({ url: url.pathname, body: JSON.parse(options.body) });
      return Response.json('inserted');
    },
  });
  const dispatch = async (body) => {
    const req = Object.assign(Readable.from([body.subarray(0, 11), body.subarray(11)]), {
      method: 'POST',
      headers: { 'Stripe-Signature': 't=' + timestamp + ',v1=' + signature },
    });
    let status;
    let data;
    await handler(req, {
      writeHead: (code) => {
        status = code;
      },
      end: (response) => {
        data = JSON.parse(response);
      },
    });
    return { status, data };
  };
  assert.equal((await dispatch(rawBody)).status, 202);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].url, '/rest/v1/rpc/record_stripe_onramp_test_event');
  assert.equal(stored[0].body.p_payload_digest, createHash('sha256').update(rawBody).digest('hex'));
  assert.equal((await dispatch(Buffer.concat([rawBody, Buffer.from(' ')]))).status, 401);
  assert.equal(stored.length, 1);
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
test('disabled, production target, conflicting signing secrets, wrong database and missing TEST mode fail closed', async () => {
  for (const config of [
    { ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'false' },
    { NODE_ENV: 'production' },
    { VERCEL_ENV: 'production', NODE_ENV: 'development' },
    { VERCEL_ENV: 'production', NODE_ENV: undefined },
    { VERCEL_ENV: 'production', NODE_ENV: 'test' },
    { SUPABASE_URL: 'https://production.example.test' },
    { STRIPE_WEBHOOK_SECRET: secret },
    { STRIPE_THIN_WEBHOOK_SECRET: secret },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: '' },
    { STRIPE_WEBHOOK_ENVIRONMENT: undefined },
    { STRIPE_WEBHOOK_ENVIRONMENT: 'live' },
  ]) {
    await assertDenied(request(), config, 503);
  }
});
test('signature, age, event type, mode, status and session identity enforced', async () => {
  await assertDenied(request({}, {}, 'wrong'), {}, 401);
  await assertDenied(request({}, {}, secret, timestamp - 301), {}, 401);
  await assertDenied(request({ livemode: true }), {}, 403);
  for (const req of [
    request({ type: 'invoice.paid' }),
    request({ created: -1 }),
    request({ id: 'invalid' }),
    request({}, { livemode: true }),
    request({}, { status: 'unknown' }),
    request({}, { id: 'not_a_session' }),
    request({}, { object: 'payment_intent' }),
  ]) {
    await assertDenied(req, {}, 422);
  }
});
test('oversize and non-POST requests rejected before credentials or storage', async () => {
  await assertDenied({ ...request(), method: 'GET' }, {}, 405);
  await assertDenied({ ...request(), rawBody: Buffer.alloc(1_048_577) }, {}, 413);
});
test('all five documented session statuses are admitted as evidence, not ledger state', async () => {
  for (const status of [
    'initialized',
    'requires_payment',
    'fulfillment_processing',
    'fulfillment_complete',
    'rejected',
  ]) {
    const stored = [];
    const result = await invoke(request({}, { status }), {}, async (url, options) => {
      stored.push({ url: url.pathname, body: JSON.parse(options.body) });
      return Response.json('inserted');
    });
    assert.equal(result.statusCode, 202);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].url, '/rest/v1/rpc/record_stripe_onramp_test_event');
    assert.equal(stored[0].body.p_status, status);
  }
});
test('Dev-only inbox SQL is excluded from canonical production migration history', async () => {
  const standardMigrations = new URL('../../../supabase/migrations/', import.meta.url);
  const names = await readdir(standardMigrations);
  assert.equal(
    names.some((name) => name.includes('stripe_onramp_test_event_inbox')),
    false,
  );
  for (const name of names.filter((name) => name.endsWith('.sql'))) {
    const sql = await readFile(new URL(name, standardMigrations), 'utf8');
    assert.doesNotMatch(
      sql,
      /(?:create\s+table|create\s+function)\s+(?:public\.)?(?:stripe_onramp_test_event_inbox|record_stripe_onramp_test_event)\b/i,
    );
  }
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
          '../../../supabase/dev-migrations/20261216140000_stripe_onramp_test_event_inbox.sql',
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
