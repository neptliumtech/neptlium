import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { authenticateAlchemyAddressActivity } from '../dist/alchemy-ingress-contract.js';

const signingKey = 'unit-test-only-alchemy-key';
const base = {
  webhookId: 'wh_fixture',
  id: 'evt_fixture',
  createdAt: '2026-12-21T00:00:00.000Z',
  type: 'ADDRESS_ACTIVITY',
  event: { network: 'BASE_MAINNET', activity: [] },
};
function request(payload, overrides = {}) {
  const rawBody = Buffer.from(JSON.stringify(payload));
  return {
    rawBody,
    signatureHeader: createHmac('sha256', signingKey).update(rawBody).digest('hex'),
    signingKey,
    webhookId: 'wh_fixture',
    environment: 'production',
    ...overrides,
  };
}
test('authenticated ADDRESS_ACTIVITY binds event ID to signed payload', () => {
  const result = authenticateAlchemyAddressActivity(request(base));
  assert.equal(result.eventId, 'evt_fixture');
  assert.equal(result.payload.type, 'ADDRESS_ACTIVITY');
});
test('altered body and invalid HMAC fail closed', () => {
  const good = request(base);
  assert.throws(() => authenticateAlchemyAddressActivity({ ...good, rawBody: Buffer.from('{"id":"altered"}') }));
  assert.throws(() => authenticateAlchemyAddressActivity({ ...good, signatureHeader: '00'.repeat(32) }));
});
test('GraphQL and cross-environment payloads are rejected even with valid signatures', () => {
  assert.throws(() => authenticateAlchemyAddressActivity(request({ ...base, type: 'GRAPHQL' })));
  assert.throws(() => authenticateAlchemyAddressActivity(request({ ...base, event: { network: 'BASE_SEPOLIA', activity: [] } })));
  assert.throws(() => authenticateAlchemyAddressActivity(request(base, { webhookId: 'wh_other' })));
});
test('malformed JSON, empty body, oversized body are rejected', () => {
  const rawBody = Buffer.from('{');
  assert.throws(() => authenticateAlchemyAddressActivity({
    ...request(base), rawBody,
    signatureHeader: createHmac('sha256', signingKey).update(rawBody).digest('hex'),
  }));
  assert.throws(() => authenticateAlchemyAddressActivity(request(base, { rawBody: Buffer.alloc(0) })));
  assert.throws(() => authenticateAlchemyAddressActivity(request(base, { rawBody: Buffer.alloc(1_048_577) })));
});
