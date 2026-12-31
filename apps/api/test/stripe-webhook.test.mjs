import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyStripeWebhook } from '../dist/stripe-webhook.js';

function signature(secret, timestamp, rawBody) {
  const signed = Buffer.concat([Buffer.from(`${timestamp}.`), rawBody]);
  return createHmac('sha256', secret).update(signed).digest('hex');
}

test('Stripe webhook verifies raw body and preserves LIVE environment', () => {
  const secret = 'whsec_test_fixture';
  const now = 1_800_000_000;
  const rawBody = Buffer.from(JSON.stringify({ id: 'evt_live_1', created: now, type: 'treasury.inbound_transfer.succeeded', livemode: true }));
  const header = `t=${now},v1=${signature(secret, now, rawBody)}`;
  const event = verifyStripeWebhook({ rawBody, signatureHeader: header, endpointSecret: secret, toleranceSeconds: 300, nowSeconds: now });
  assert.equal(event.id, 'evt_live_1');
  assert.equal(event.environment, 'live');
});

test('Stripe webhook rejects tampered payloads and stale timestamps', () => {
  const secret = 'whsec_test_fixture';
  const now = 1_800_000_000;
  const rawBody = Buffer.from(JSON.stringify({ id: 'evt_1', created: now, type: 'event', livemode: false }));
  const header = `t=${now},v1=${signature(secret, now, rawBody)}`;
  assert.throws(() => verifyStripeWebhook({
    rawBody: Buffer.from(JSON.stringify({ id: 'evt_1', type: 'tampered', livemode: false })),
    signatureHeader: header,
    endpointSecret: secret,
    toleranceSeconds: 300,
    nowSeconds: now,
  }));
  assert.throws(() => verifyStripeWebhook({
    rawBody,
    signatureHeader: header,
    endpointSecret: secret,
    toleranceSeconds: 300,
    nowSeconds: now + 301,
  }));
});

test('Stripe accepts rotating signatures but rejects ambiguous timestamps and invalid UTF-8', () => {
  const endpointSecret = 'whsec_fixture';
  const nowSeconds = 1_800_000_000;
  const body = Buffer.from(JSON.stringify({ id: 'evt_1', created: nowSeconds, type: 'event', livemode: false }));
  function verify(rawBody, suffix = '') {
    const valid = signature(endpointSecret, nowSeconds, rawBody);
    const signatureHeader = `t=${nowSeconds},v1=${'0'.repeat(64)},v1=${valid}${suffix}`;
    return verifyStripeWebhook({ rawBody, signatureHeader, endpointSecret, nowSeconds, toleranceSeconds: 300 });
  }
  assert.equal(verify(body).environment, 'test');
  assert.throws(() => verify(body, ',t=1'), { code: 'invalid_webhook' });
  const invalid = Buffer.from(body);
  invalid[body.indexOf('"event"') + 1] = 0xff;
  assert.throws(() => verify(invalid), { code: 'invalid_webhook' });
});
