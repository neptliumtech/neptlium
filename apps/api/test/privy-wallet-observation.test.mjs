import test from 'node:test';
import assert from 'node:assert/strict';
import { observePrivyDevelopmentWallet } from '../dist/privy-wallet-observation.js';

const config = { environment: 'development', appId: 'test-app', readOnlyAppSecret: 'test-only-placeholder' };
const principal = {
  id: '12345678-1234-4123-8123-123456789012',
  provider: 'SUPABASE_AUTH',
  providerSubject: '87654321-1234-4123-8123-123456789012',
  assuranceLevel: 'aal2',
};
const binding = {
  environment: 'development', state: 'verified', principalId: principal.id,
  supabaseSubject: principal.providerSubject, appId: config.appId, privyUserId: 'did:privy:test-user',
  walletId: 'test-wallet', ownerQuorumId: 'test-quorum', address: '0x' + 'ab'.repeat(20),
};
const customAuth = { type: 'custom_auth', custom_user_id: principal.providerSubject };
const embedded = {
  type: 'wallet', id: binding.walletId, address: binding.address, chain_type: 'ethereum',
  wallet_client: 'privy', wallet_client_type: 'privy', connector_type: 'embedded',
  imported: false, delegated: false, user_can_sign: true,
};
const user = { id: binding.privyUserId, is_guest: false, linked_accounts: [
  { type: 'email', address: 'unused@example.test' }, customAuth, embedded,
] };
const wallet = {
  id: binding.walletId, address: binding.address, chain_type: 'ethereum', owner_id: binding.ownerQuorumId,
  archived_at: null, exported_at: null, imported_at: null, parent_wallet_id: null, additional_signers: [],
};
function response(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
}
function transport(overrides = {}) {
  const calls = [];
  return {
    calls,
    request: async (url, init) => {
      calls.push({ url, init });
      if (url === 'https://api.privy.io/v1/users/custom_auth/id') return response(overrides.user ?? user, overrides.userStatus ?? 200);
      if (url === 'https://api.privy.io/v1/wallets/test-wallet') return response(overrides.wallet ?? wallet, overrides.walletStatus ?? 200);
      throw new Error('Unexpected endpoint');
    },
  };
}

test('reads approved binding using Supabase subject, with no financial authority or PII return', async () => {
  const { calls, request } = transport();
  const observed = await observePrivyDevelopmentWallet(config, principal, binding, request);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), { custom_user_id: principal.providerSubject });
  assert.equal(calls[1].init.method, 'GET');
  assert.ok(calls.every(({ init }) => init.redirect === 'error' && init.headers['privy-app-id'] === config.appId));
  assert.equal(calls[0].init.headers.authorization, 'Basic ' + Buffer.from(config.appId + ':' + config.readOnlyAppSecret).toString('base64'));
  assert.equal(observed.principalId, principal.id);
  assert.equal(observed.address, binding.address);
  assert.equal(observed.canonical, false);
  assert.equal(observed.fundingAuthorized, false);
  assert.doesNotMatch(JSON.stringify(observed), /unused@example\.test|test-only-placeholder/);
});

for (const [name, patch] of [
  ['cross-principal', { principalId: '11111111-1111-4111-8111-111111111111' }],
  ['cross-subject', { supabaseSubject: '11111111-1111-4111-8111-111111111111' }],
  ['cross-app', { appId: 'unrelated-app' }],
  ['unverified', { state: 'pending' }],
  ['malformed wallet identifier', { walletId: '../admin' }],
  ['zero address', { address: '0x' + '0'.repeat(40) }],
]) {
  test('rejects ' + name + ' before contacting Privy', async () => {
    const { calls, request } = transport();
    await assert.rejects(observePrivyDevelopmentWallet(config, principal, { ...binding, ...patch }, request), { code: 'provider_wallet_conflict' });
    assert.equal(calls.length, 0);
  });
}

test('rejects cross-environment input and missing credentials before network', async () => {
  const { calls, request } = transport();
  await assert.rejects(observePrivyDevelopmentWallet({ ...config, environment: 'production' }, principal, binding, request), { code: 'provider_environment_mismatch' });
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, { ...binding, environment: 'production' }, request), { code: 'provider_environment_mismatch' });
  await assert.rejects(observePrivyDevelopmentWallet({ ...config, readOnlyAppSecret: '' }, principal, binding, request), { code: 'provider_not_configured' });
  assert.equal(calls.length, 0);
});

for (const [name, patch] of [
  ['wrong user', { id: 'did:privy:other' }],
  ['guest user', { is_guest: true }],
  ['missing guest status', { is_guest: undefined }],
  ['frozen user', { frozen_at: 123 }],
]) {
  test('rejects ' + name + ' before wallet lookup', async () => {
    const { calls, request } = transport({ user: { ...user, ...patch } });
    await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request), { code: 'provider_wallet_conflict' });
    assert.equal(calls.length, 1);
  });
}

test('a separately linked external wallet never overrides the approved embedded destination', async () => {
  const external = { type: 'wallet', address: '0x' + 'ff'.repeat(20), chain_type: 'ethereum',
    wallet_client: 'unknown', wallet_client_type: 'coinbase_wallet', connector_type: 'wallet_connect' };
  const { calls, request } = transport({ user: { ...user, linked_accounts: [external, ...user.linked_accounts] } });
  const observed = await observePrivyDevelopmentWallet(config, principal, binding, request);
  assert.equal(observed.address, binding.address);
  assert.equal(observed.fundingAuthorized, false);
  assert.equal(calls.length, 2);
});

for (const [name, links] of [
  ['missing custom authentication', [embedded]],
  ['wrong Supabase subject', [{ ...customAuth, custom_user_id: principal.id }, embedded]],
  ['duplicate custom authentication', [customAuth, customAuth, embedded]],
  ['missing wallet link', [customAuth]],
  ['duplicate wallet link', [customAuth, embedded, embedded]],
  ['wrong wallet ID', [customAuth, { ...embedded, id: 'another-wallet' }]],
  ['null wallet ID', [customAuth, { ...embedded, id: null }]],
  ['wrong address', [customAuth, { ...embedded, address: '0x' + 'cd'.repeat(20) }]],
  ['Phantom wallet', [customAuth, { ...embedded, wallet_client: 'unknown', wallet_client_type: 'phantom' }]],
  ['Coinbase wallet', [customAuth, { ...embedded, connector_type: 'wallet_connect', wallet_client_type: 'coinbase_wallet' }]],
  ['smart wallet', [customAuth, { ...embedded, type: 'smart_wallet' }]],
  ['ambiguous same address', [customAuth, embedded, { type: 'wallet', address: binding.address, wallet_client: 'unknown' }]],
  ['cross-app wallet', [customAuth, { ...embedded, type: 'cross_app' }]],
  ['other chain', [customAuth, { ...embedded, chain_type: 'solana' }]],
  ['imported wallet', [customAuth, { ...embedded, imported: true }]],
  ['delegated wallet', [customAuth, { ...embedded, delegated: true }]],
  ['customer cannot sign', [customAuth, { ...embedded, user_can_sign: false }]],
  ['unknown customer control', [customAuth, { ...embedded, user_can_sign: undefined }]],
  ['unknown delegation', [customAuth, { ...embedded, delegated: undefined }]],
  ['unknown import state', [customAuth, { ...embedded, imported: undefined }]],
  ['malformed link', [customAuth, embedded, null]],
  ['absent links', undefined],
  ['unbounded linked accounts', [customAuth, embedded, ...Array(255).fill({ type: 'email' })]],
]) {
  test('rejects linked-account evidence: ' + name, async () => {
    const { calls, request } = transport({ user: { ...user, linked_accounts: links } });
    await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request), { code: 'provider_wallet_conflict' });
    assert.equal(calls.length, 1);
  });
}

for (const [name, patch] of [
  ['wallet ID mismatch', { id: 'wrong-wallet' }],
  ['address mismatch', { address: '0x' + 'cd'.repeat(20) }],
  ['chain mismatch', { chain_type: 'solana' }],
  ['quorum change', { owner_id: 'other-quorum' }],
  ['archived wallet', { archived_at: 123 }],
  ['exported wallet', { exported_at: 123 }],
  ['imported wallet', { imported_at: 123 }],
  ['parent wallet', { parent_wallet_id: 'parent-id' }],
  ['additional signer', { additional_signers: [{ signer_id: 'other' }] }],
  ['unknown lifecycle', { archived_at: undefined }],
]) {
  test('rejects ' + name, async () => {
    const { request } = transport({ wallet: { ...wallet, ...patch } });
    await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request), { code: 'provider_wallet_conflict' });
  });
}

test('provider failures are sanitized and fail closed', async () => {
  for (const status of [401, 403, 429, 500]) {
    const { request } = transport({ walletStatus: status });
    await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request), { code: 'provider_unavailable' });
  }
  const { request } = transport({ walletStatus: 404 });
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request), { code: 'provider_wallet_not_linked' });
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, async () => { throw new Error(config.readOnlyAppSecret); }),
    (error) => error.code === 'provider_unavailable' && !error.message.includes(config.readOnlyAppSecret));
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, async () => new Response('malformed', { status: 200 })),
    { code: 'provider_response_invalid' });
});
