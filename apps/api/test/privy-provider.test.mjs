import test from 'node:test';
import assert from 'node:assert/strict';
import { PrivyReadOnlyProvider } from '../dist/privy-provider.js';

const address = '0x' + 'a'.repeat(40);
const binding = { providerWalletId: 'wallet_1', address, ownerId: 'account_1' };
const credentials = { appId: 'test-app', appSecret: 'test-secret' };
test('bound wallet inspection stays disabled and uses fixed provider origin', async () => {
  const provider = new PrivyReadOnlyProvider(credentials, async () => binding, async (url, options) => {
    assert.equal(url, 'https://api.privy.io/v1/wallets/wallet_1');
    assert.equal(options.redirect, 'error');
    return Response.json({ id: 'wallet_1', chain_type: 'ethereum', address });
  });
  const wallet = await provider.inspectBoundWallet('wallet_1', 'account_1');
  assert.equal(wallet.status, 'disabled');
  assert.equal(wallet.environment, 'testnet');
  assert.equal(provider.supports(), false);
  await assert.rejects(provider.provisionWallet());
  await assert.rejects(provider.createTransfer());
});
test('missing binding prevents outbound request', async () => {
  const provider = new PrivyReadOnlyProvider(credentials, async () => undefined, async () => {
    assert.fail('unexpected provider request');
  });
  await assert.rejects(provider.inspectBoundWallet('wallet_1', 'account_1'));
});
test('mismatched provider address is rejected', async () => {
  const provider = new PrivyReadOnlyProvider(credentials, async () => binding, async () =>
    Response.json({ id: 'wallet_1', chain_type: 'ethereum', address: '0x' + 'b'.repeat(40) }));
  await assert.rejects(provider.inspectBoundWallet('wallet_1', 'account_1'));
});

test('different canonical owner is rejected before provider access', async () => {
  const provider = new PrivyReadOnlyProvider(credentials, async () => binding, async () => {
    assert.fail('unexpected provider request');
  });
  await assert.rejects(provider.inspectBoundWallet('wallet_1', 'account_2'));
});
