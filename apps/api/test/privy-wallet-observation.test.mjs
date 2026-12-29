import test from 'node:test';
import assert from 'node:assert/strict';
import { observePrivyDevelopmentWallet, observePrivyDevelopmentWalletQuorum } from '../dist/privy-wallet-observation.js';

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


const quorumBinding = { ...binding, expectedPolicyIds: ['policy-a'] };
const quorumWallet = { ...wallet, automations: [], policy_ids: ['policy-a'] };
const quorum = { id: binding.ownerQuorumId, authorization_threshold: 1,
  user_ids: [binding.privyUserId], authorization_keys: [], key_quorum_ids: [] };
const endpoints = [
  'https://api.privy.io/v1/users/custom_auth/id',
  'https://api.privy.io/v1/wallets/test-wallet',
  'https://api.privy.io/v1/key_quorums/test-quorum',
];

for (const [name, observe, deferredAt, count] of [
  ['wallet after user lookup begins', observePrivyDevelopmentWallet, 0, 2],
  ['quorum after user lookup begins', observePrivyDevelopmentWalletQuorum, 0, 3],
  ['quorum after wallet lookup begins', observePrivyDevelopmentWalletQuorum, 1, 3],
]) {
  test('snapshots credential, principal and full binding: ' + name, async () => {
    const mutableConfig = { ...config };
    const mutablePrincipal = { ...principal };
    const mutableBinding = { ...quorumBinding, expectedPolicyIds: [...quorumBinding.expectedPolicyIds] };
    let enter, release;
    const entered = new Promise(resolve => { enter = resolve; });
    const held = new Promise(resolve => { release = resolve; });
    const calls = [];
    const request = async (url, init) => {
      const index = calls.length;
      calls.push({ url, init });
      assert.equal(url, endpoints[index]);
      if (index === deferredAt) { enter(); await held; }
      return response([user, quorumWallet, quorum][index]);
    };
    const pending = observe(mutableConfig, mutablePrincipal, mutableBinding, request);
    await entered;
    Object.assign(mutableConfig, { environment: 'production', appId: 'other-app', readOnlyAppSecret: 'replacement-secret' });
    Object.assign(mutablePrincipal, { id: '11111111-1111-4111-8111-111111111111', providerSubject: principal.id });
    Object.assign(mutableBinding, { principalId: mutablePrincipal.id, supabaseSubject: mutablePrincipal.providerSubject,
      appId: mutableConfig.appId, environment: 'production', state: 'pending', privyUserId: 'did:privy:other',
      walletId: 'other-wallet', ownerQuorumId: 'other-quorum', address: '0x' + 'cd'.repeat(20) });
    mutableBinding.expectedPolicyIds.splice(0, 1, 'other-policy');
    release();
    const result = await pending;
    assert.equal(calls.length, count);
    const originalAuth = 'Basic ' + Buffer.from(config.appId + ':' + config.readOnlyAppSecret).toString('base64');
    assert.ok(calls.every(({ init }) => init.headers.authorization === originalAuth && init.headers['privy-app-id'] === config.appId));
    assert.deepEqual(JSON.parse(calls[0].init.body), { custom_user_id: principal.providerSubject });
    assert.equal(result.principalId, principal.id);
    assert.equal(result.appId, config.appId);
    assert.equal(result.walletId, binding.walletId);
    assert.equal(result.ownerQuorumId, binding.ownerQuorumId);
    assert.equal(result.privyUserId, binding.privyUserId);
    assert.equal(result.environment, 'development');
    assert.equal(result.fundingAuthorized, false);
    if (count === 3) assert.equal(result.customerOnlyQuorumObserved, true);
    else assert.equal(result.address, binding.address);
  });
}

// The provider may omit or understate Content-Length. Measure actual streamed
// bytes and cancel the reader without reading all of an oversized response.
for (const [name, index] of [['user', 0], ['wallet', 1], ['quorum', 2]]) {
  test('cancels oversized streamed ' + name + ' response before parsing or further lookup', async () => {
    let pulls = 0;
    let cancelled = false;
    const calls = [];
    const oversized = () => new Response(new ReadableStream({
      pull(controller) {
        if (++pulls > 20) controller.close();
        else controller.enqueue(new Uint8Array(64 * 1024).fill(0x20));
      },
      cancel() { cancelled = true; },
    }), { status: 200, headers: index === 1 ? { 'Content-Length': '1' } : {} });
    const request = async (url) => {
      const n = calls.length;
      calls.push(url);
      assert.equal(url, endpoints[n]);
      return n === index ? oversized() : response([user, quorumWallet, quorum][n]);
    };
    await assert.rejects(observePrivyDevelopmentWalletQuorum(config, principal, quorumBinding, request),
      { code: 'provider_response_invalid' });
    assert.deepEqual(calls, endpoints.slice(0, index + 1));
    assert.equal(cancelled, true);
    assert.ok(pulls <= 6, 'streamed body should be stopped at the byte cap');
  });
}


test('accepts valid UTF-8 JSON exactly at the response-byte limit', async () => {
  const json = Buffer.from(JSON.stringify({ ...user, ignored: '\u00e9' }));
  const body = Buffer.concat([json, Buffer.alloc(256 * 1024 - json.length, 0x20)]);
  const request = async url => url === endpoints[0]
    ? new Response(body, { status: 200, headers: { 'Content-Length': String(body.length) } })
    : response(wallet);
  const observation = await observePrivyDevelopmentWallet(config, principal, binding, request);
  assert.equal(observation.walletId, binding.walletId);
});

test('advertised oversized body is cancelled before reading evidence', async () => {
  let cancelled = false;
  let pulls = 0;
  const request = async () => new Response(new ReadableStream({
    pull(controller) { pulls++; controller.enqueue(new Uint8Array([0x20])); },
    cancel() { cancelled = true; },
  }), { status: 200, headers: { 'Content-Length': String(256 * 1024 + 1) } });
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding, request),
    { code: 'provider_response_invalid' });
  assert.equal(cancelled, true);
  assert.ok(pulls <= 1);
});

test('malformed UTF-8 is rejected without provider text disclosure', async () => {
  // Invalid UTF-8 in an otherwise parseable ancillary JSON text value.
  const body = Buffer.concat([Buffer.from('{"ignored":"'), Buffer.from([0xc3, 0x28]), Buffer.from('"}')]);
  await assert.rejects(observePrivyDevelopmentWallet(config, principal, binding,
    async () => new Response(body, { status: 200 })), { code: 'provider_response_invalid' });
});
