import test from 'node:test';
import assert from 'node:assert/strict';
import { PrivyReadOnlyProvider } from '../dist/privy-provider.js';

const address = '0x' + 'a'.repeat(40);
const binding = { appId: 'test-app', environment: 'testnet', chainId: 84532, providerWalletId: 'wallet_1', address, ownerId: 'account_1' };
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

test('application and network isolation is checked before inspection', async () => {
  let calls = 0;
  for (const change of [{ appId: 'other' }, { chainId: 8453 }, { environment: 'live' },
    { chainId: undefined }, { address: '0x' + '0'.repeat(40) }]) {
    const provider = new PrivyReadOnlyProvider(credentials, async () => ({ ...binding, ...change }),
      async () => { calls++; throw new Error(); });
    await assert.rejects(provider.inspectBoundWallet('wallet_1', 'account_1'), { code: 'provider_response_invalid' });
  }
  assert.equal(calls, 0);
});

test('transport errors and invalid JSON never expose upstream details', async () => {
  for (const request of [async () => { throw new Error('private detail'); },
    async () => new Response('private detail')]) {
    const provider = new PrivyReadOnlyProvider(credentials, async () => binding, request);
    await assert.rejects(provider.inspectBoundWallet('wallet_1', 'account_1'), {
      status: 503, code: 'provider_response_invalid', message: 'Wallet binding could not be verified',
    });
  }
});

test('personal inspection verifies the session and rechecks the binding after provider lookup', async () => {
  const { inspectPersonalPrivyWallet } = await import('../dist/privy-personal.js');
  const { DEV_SUPABASE_ORIGIN } = await import('../dist/config.js');
  const config = { NODE_ENV: 'test', SUPABASE_URL: DEV_SUPABASE_ORIGIN,
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture', SUPABASE_ANON_KEY: 'public-fixture', ENABLE_MAINNET: false };
  const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const subject = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const row = { ...binding, ownerId: owner };
  for (const mode of ['success', 'ambiguous', 'invalid', 'revoked', 'wrong-owner', 'production']) {
    const calls = [];
    const request = async (url, options) => {
      const path = new URL(url).pathname;
      calls.push(path);
      assert.equal(options.redirect, 'error');
      if (path === '/auth/v1/user') {
        assert.equal(options.headers.authorization, 'Bearer user-session');
        return Response.json({ id: subject }, { status: mode === 'invalid' ? 401 : 200 });
      }
      if (path.endsWith('identity_provider_subjects')) return Response.json([{ principal_id: owner }]);
      if (path.endsWith('identity_principals')) return Response.json([{ id: owner, status: 'ACTIVE' }]);
      if (path.endsWith('inspect_personal_privy_binding')) {
        assert.deepEqual(JSON.parse(options.body), { p_subject: subject, p_principal: owner,
          p_application: 'test-app', p_wallet: 'wallet_1' });
        assert.equal(options.headers.apikey, config.SUPABASE_SERVICE_ROLE_KEY);
        if (mode === 'ambiguous') return Response.json([row, row]);
        if (mode === 'wrong-owner') return Response.json([binding]);
        if (mode === 'revoked' && calls.includes('/v1/wallets/wallet_1')) return Response.json([]);
        return Response.json([row]);
      }
      assert.equal(url, 'https://api.privy.io/v1/wallets/wallet_1');
      assert.equal(options.headers.apikey, undefined);
      return Response.json({ id: 'wallet_1', address, chain_type: 'ethereum' });
    };
    const operation = inspectPersonalPrivyWallet(
      mode === 'production' ? { ...config, NODE_ENV: 'production' } : config,
      credentials, 'user-session', 'wallet_1', request);
    if (mode === 'success') assert.equal((await operation).status, 'disabled');
    else await assert.rejects(operation, { status: mode === 'invalid' ? 401 : 503 });
    assert.equal(calls.filter(path => path.startsWith('/v1/wallets')).length,
      ['success', 'revoked'].includes(mode) ? 1 : 0);
    if (mode === 'production') assert.equal(calls.length, 0);
  }
});

test('only transient GET failures retry once within the same deadline and a fresh binding', async () => {
  for (const mode of ['recovered', 'exhausted', 'revoked', 'cooldown', 'unauthorized']) {
    const signals = [];
    let reads = 0;
    const provider = new PrivyReadOnlyProvider(credentials,
      async () => ++reads > 1 && mode === 'revoked' ? undefined : binding,
      async (_url, options) => {
        signals.push(options.signal);
        if (mode === 'recovered' && signals.length === 2)
          return Response.json({ id: 'wallet_1', address, chain_type: 'ethereum' });
        return new Response(null, { status: mode === 'unauthorized' ? 401 : 503,
          headers: mode === 'cooldown' ? { 'retry-after': '60' } : {} });
      });
    const result = provider.inspectBoundWallet('wallet_1', 'account_1');
    if (mode === 'recovered') assert.equal((await result).status, 'disabled');
    else await assert.rejects(result, { code: 'provider_response_invalid' });
    assert.equal(signals.length, ['recovered', 'exhausted'].includes(mode) ? 2 : 1);
    assert.ok(signals.every(signal => signal === signals[0]));
  }
});
