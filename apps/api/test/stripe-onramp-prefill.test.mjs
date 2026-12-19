import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareStripeOnrampPrefill } from '../src/stripe-onramp-prefill.ts';

const ownerId = 'owner-a';
const fundingIntentId = 'intent-a';
const address = '0x' + '12'.repeat(20);
const intent = {
  id: fundingIntentId,
  ownerId,
  environment: 'TEST',
  rail: 'USDC_BASE',
  asset: 'USDC',
  network: 'BASE',
  state: 'AUTHORIZED',
};
const route = {
  ownerId,
  fundingIntentId,
  asset: 'USDC',
  network: 'BASE',
  status: 'active',
  memoOrTag: null,
  depositAddress: address,
};
const input = { ownerId, fundingIntentId, environment: 'TEST' };
function repository(overrides = {}) {
  return {
    async getFundingIntent(owner, id) {
      assert.equal(owner, ownerId);
      assert.equal(id, fundingIntentId);
      return { ...intent, ...overrides.intent };
    },
    async getDepositRoute(owner, id) {
      assert.equal(owner, ownerId);
      assert.equal(id, fundingIntentId);
      return overrides.missing ? null : { ...route, ...overrides.route };
    },
  };
}

test('prefills and locks the exact authorized USDC Base route; never sends caller address or identity', async () => {
  const params = await prepareStripeOnrampPrefill(repository(), {
    ...input,
    wallet_address: 'attacker',
    source_amount: '1',
  });
  assert.deepEqual(Object.fromEntries(params), {
    'wallet_addresses[base]': address,
    lock_wallet_address: 'true',
    source_currency: 'usd',
    destination_currency: 'usdc',
    destination_network: 'base',
    'destination_currencies[]': 'usdc',
    'destination_networks[]': 'base',
  });
});

for (const [label, overrides] of [
  ['wrong owner', { intent: { ownerId: 'owner-b' } }],
  ['wrong intent', { intent: { id: 'intent-b' } }],
  ['wrong environment', { intent: { environment: 'LIVE' } }],
  ['wrong rail', { intent: { rail: 'ETH_BASE' } }],
  ['wrong asset', { intent: { asset: 'ETH' } }],
  ['wrong network', { intent: { network: 'ETHEREUM' } }],
  ['unapproved intent', { intent: { state: 'CREATED' } }],
  ['settled intent', { intent: { state: 'AVAILABLE' } }],
  ['missing route', { missing: true }],
  ['foreign route', { route: { ownerId: 'owner-b' } }],
  ['misbound route', { route: { fundingIntentId: 'intent-b' } }],
  ['suspended route', { route: { status: 'suspended' } }],
  ['wrong route asset', { route: { asset: 'ETH' } }],
  ['wrong route network', { route: { network: 'ETHEREUM' } }],
  ['memo required', { route: { memoOrTag: '123' } }],
  ['malformed address', { route: { depositAddress: 'not-an-address' } }],
  ['zero address', { route: { depositAddress: '0x' + '00'.repeat(20) } }],
]) {
  test('rejects ' + label, async () => {
    await assert.rejects(prepareStripeOnrampPrefill(repository(overrides), input), /not eligible/);
  });
}
