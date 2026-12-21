import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyAlchemyWebhook, validateAlchemyEnvelope } from '../dist/alchemy-observation.js';

const signingKey = 'unit-test-only-not-a-provider-secret';
const binding = { webhookId: 'wh_fixture', environment: 'production' };
const payload = {
  webhookId: 'wh_fixture',
  id: 'evt_fixture',
  createdAt: '2026-12-21T00:00:00Z',
  type: 'ADDRESS_ACTIVITY',
  event: { network: 'BASE_MAINNET', activity: [] },
};
const signature = (rawBody) => createHmac('sha256', signingKey).update(rawBody).digest('hex');

test('Alchemy HMAC verifies exact raw bytes, not parsed JSON equivalence', () => {
  const original = Buffer.from(JSON.stringify(payload));
  const reordered = Buffer.from(JSON.stringify({ id: payload.id, webhookId: payload.webhookId,
    createdAt: payload.createdAt, type: payload.type, event: payload.event }));
  assert.doesNotThrow(() => verifyAlchemyWebhook({
    rawBody: original, signatureHeader: signature(original), signingKey,
  }));
  assert.throws(() => verifyAlchemyWebhook({
    rawBody: reordered, signatureHeader: signature(original), signingKey,
  }));
});

test('Alchemy ingress rejects missing, malformed, and incorrect signatures', () => {
  const rawBody = Buffer.from(JSON.stringify(payload));
  for (const signatureHeader of [undefined, '', 'bad', '00'.repeat(32)]) {
    assert.throws(() => verifyAlchemyWebhook({ rawBody, signatureHeader, signingKey }));
  }
  assert.throws(() => verifyAlchemyWebhook({
    rawBody, signatureHeader: signature(rawBody), signingKey: undefined,
  }));
});

test('Alchemy production envelope remains bound to webhook, event type, and Base Mainnet', () => {
  assert.equal(validateAlchemyEnvelope(payload, binding).id, payload.id);
  const invalid = [
    { ...payload, webhookId: 'wh_other' },
    { ...payload, type: 'GRAPHQL' },
    { ...payload, event: { ...payload.event, network: 'BASE_SEPOLIA' } },
    { ...payload, event: { ...payload.event, activity: null } },
    { ...payload, createdAt: 'invalid' },
    { ...payload, id: '' },
  ];
  for (const candidate of invalid) {
    assert.throws(() => validateAlchemyEnvelope(candidate, binding));
  }
  assert.throws(() => validateAlchemyEnvelope(payload, {
    webhookId: binding.webhookId, environment: 'testnet',
  }));
});

test('Alchemy GRAPHQL cannot be treated as ADDRESS_ACTIVITY even when signed', () => {
  const graphql = { ...payload, type: 'GRAPHQL' };
  const rawBody = Buffer.from(JSON.stringify(graphql));
  assert.doesNotThrow(() => verifyAlchemyWebhook({
    rawBody, signatureHeader: signature(rawBody), signingKey,
  }));
  assert.throws(() => validateAlchemyEnvelope(graphql, binding));
});
