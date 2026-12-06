import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../dist/config.js';
import {
  executeStripeThinWebhook,
  STRIPE_V2_API_VERSION,
} from '../dist/stripe-thin-ingress.js';

const endpointSecret = 'whsec_thin_test_only';
const timestamp = 1796558400;
const now = new Date(timestamp * 1000);
const notification = {
  id: 'evt_test_65thinEventFixture',
  object: 'v2.core.event',
  type: 'v1.billing.meter.error_report_triggered',
  livemode: false,
  created: '2026-12-06T12:00:00.000Z',
  context: null,
  reason: null,
  related_object: { id: 'mtr_1', type: 'billing.meter', url: '/v1/billing/meters/mtr_1' },
};
const fullEvent = { ...notification, data: { developer_message_summary: 'fixture' }, changes: {} };
const raw = (value = notification) => Buffer.from(JSON.stringify(value));
const signature = (body, secret = endpointSecret, at = timestamp) =>
  `t=${at},v1=${createHmac('sha256', secret).update(`${at}.`).update(body).digest('hex')}`;
const config = (overrides = {}) =>
  loadConfig({
    NODE_ENV: 'test',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-key',
    STRIPE_THIN_WEBHOOK_SECRET: endpointSecret,
    STRIPE_EVENTS_READ_KEY: 'rk_test_events_read_fixture',
    STRIPE_WEBHOOK_ENVIRONMENT: 'test',
    ...overrides,
  });

function boundary(calls, { event = fullEvent, eventStatus = 200, duplicate = false, claim } = {}) {
  let stored;
  return async (url, init = {}) => {
    const target = String(url);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ url: target, method: init.method, headers: init.headers, body });
    if (target.startsWith('https://api.stripe.com/'))
      return Response.json(event, { status: eventStatus });
    if (target.endsWith('/provider_webhook_inbox')) {
      stored = body;
      return new Response('', { status: duplicate ? 409 : 201 });
    }
    if (target.includes('select=payload_digest'))
      return Response.json([{ payload_digest: stored?.payload_digest ?? calls.digest }]);
    if (target.endsWith('/rpc/claim_provider_webhook_v2'))
      return Response.json(
        claim ?? { acquired: true, state: 'processing', token: 'fence-thin', payload: stored?.payload ?? event },
      );
    if (target.endsWith('/rpc/finish_provider_webhook_v2')) return Response.json({ state: 'processed' });
    if (target.endsWith('/rpc/fail_provider_webhook_v2')) return Response.json({ state: 'recorded' });
    assert.fail(`Unexpected boundary: ${target}`);
  };
}

async function run({ payload = notification, header, options, overrides } = {}) {
  const calls = [];
  const body = raw(payload);
  const response = await executeStripeThinWebhook(
    { method: 'POST', headers: { 'stripe-signature': header ?? signature(body) }, rawBody: body },
    { config: config(overrides), fetch: boundary(calls, options), now: () => now },
  );
  return { response, calls, result: JSON.parse(response.body) };
}

test('verified thin notification is retrieved with the read key, stored once and recorded as evidence only', async () => {
  const { response, calls, result } = await run();
  assert.equal(response.statusCode, 202);
  assert.equal(result.action, 'processed');
  const retrieval = calls[0];
  assert.equal(retrieval.url, `https://api.stripe.com/v2/core/events/${notification.id}`);
  assert.equal(retrieval.method, 'GET');
  assert.equal(retrieval.headers.authorization, 'Bearer rk_test_events_read_fixture');
  assert.equal(retrieval.headers['stripe-version'], STRIPE_V2_API_VERSION);
  const inbox = calls.find((call) => call.url.endsWith('/provider_webhook_inbox')).body;
  assert.equal(inbox.provider, 'stripe_v2');
  assert.equal(inbox.environment, 'test');
  assert.equal(inbox.provider_event_id, notification.id);
  assert.deepEqual(inbox.payload, fullEvent, 'the retrieved event, not the notification, is durable');
  const finish = calls.find((call) => call.url.endsWith('/rpc/finish_provider_webhook_v2')).body;
  assert.equal(finish.p_provider, 'stripe_v2');
  assert.deepEqual(finish.p_disposition, {
    action: 'evidence_recorded',
    reason: 'stripe_thin_event_evidence_only',
  });
  assert.doesNotMatch(
    JSON.stringify(calls.map((call) => call.url)),
    /subscriptions|settlement_evidence|ledger_|portfolios|transactions|balances/,
  );
});

test('signature, tolerance and secret separation are enforced before any network call', async () => {
  for (const header of [
    undefined,
    signature(raw(), 'whsec_snapshot_secret'),
    signature(raw(), endpointSecret, timestamp - 3600),
    't=abc,v1=00',
  ]) {
    const { response, calls } = await run({ header: header ?? '' });
    assert.equal(response.statusCode, 401);
    assert.equal(calls.length, 0);
  }
  const unconfigured = await run({ overrides: { STRIPE_THIN_WEBHOOK_SECRET: '' } });
  assert.equal(unconfigured.response.statusCode, 503);
  assert.equal(unconfigured.calls.length, 0);
});

test('snapshot-shaped or malformed notifications are rejected without retrieval', async () => {
  for (const payload of [
    { ...notification, object: 'event' },
    { ...notification, created: 1796558400 },
    { ...notification, id: 'not-an-event' },
    { ...notification, related_object: { id: 'x', type: 'y', url: 'https://evil.example/v1/x' } },
  ]) {
    const { response, calls } = await run({ payload });
    assert.equal(response.statusCode, 422);
    assert.equal(calls.length, 0);
  }
});

test('environment binding and read credential fail closed', async () => {
  const live = await run({ payload: { ...notification, livemode: true } });
  assert.equal(live.response.statusCode, 503);
  assert.equal(live.result.error.code, 'provider_environment_mismatch');
  assert.equal(live.calls.length, 0);
  const noKey = await run({ overrides: { STRIPE_EVENTS_READ_KEY: '' } });
  assert.equal(noKey.response.statusCode, 503);
  assert.equal(noKey.result.error.code, 'provider_not_configured');
  assert.equal(noKey.calls.length, 0);
});

test('retrieval failure or a mismatched retrieved event is retryable and stores nothing', async () => {
  for (const options of [
    { eventStatus: 404 },
    { eventStatus: 500 },
    { event: { ...fullEvent, type: 'v1.other' } },
    { event: { ...fullEvent, livemode: true } },
    { event: { ...fullEvent, created: '2026-12-06T12:00:01.000Z' } },
    { event: { ...fullEvent, id: 'evt_other' } },
  ]) {
    const { response, calls } = await run({ options });
    assert.equal(response.statusCode, 503);
    assert.equal(calls.length, 1, 'only the retrieval was attempted');
  }
});

test('redelivery is idempotent and a busy lease defers for provider retry', async () => {
  const duplicate = await run({
    options: { duplicate: true, claim: { acquired: false, state: 'processed' } },
  });
  assert.equal(duplicate.response.statusCode, 200);
  assert.equal(duplicate.result.duplicate, true);
  const busy = await run({ options: { claim: { acquired: false, state: 'processing' } } });
  assert.equal(busy.response.statusCode, 503);
  assert.equal(busy.result.retryable, true);
});

test('thin destination has its own serverless authority and route', () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(vercel.builds.some((entry) => entry.src === 'api/stripe-thin-webhook.js'));
  assert.deepEqual(vercel.routes[0], {
    src: '/v1/webhooks/stripe/thin',
    dest: '/api/stripe-thin-webhook.js',
  });
});
