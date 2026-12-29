import test from 'node:test';
import assert from 'node:assert/strict';
import { PrivyCustomerBindingEvidence } from '../dist/privy-customer-binding-evidence.js';

const config = { environment: 'development', appId: 'test-app', readOnlyAppSecret: 'synthetic-read-only-secret' };
const principal = {
  id: '11111111-1111-4111-8111-111111111111',
  provider: 'SUPABASE_AUTH', providerSubject: '22222222-2222-4222-8222-222222222222', assuranceLevel: 'aal2',
};
const binding = {
  state: 'verified', environment: 'development', appId: config.appId,
  principalId: principal.id, supabaseSubject: principal.providerSubject,
  privyUserId: 'did:privy:fixture', walletId: 'wallet-1', ownerQuorumId: 'quorum-1',
  address: '0x' + 'cd'.repeat(20), expectedPolicyIds: ['policy-b', 'policy-a'],
};
const linkedAuth = { type: 'custom_auth', custom_user_id: principal.providerSubject };
const linkedWallet = {
  type: 'wallet', id: binding.walletId, address: binding.address, chain_type: 'ethereum',
  wallet_client: 'privy', wallet_client_type: 'privy', connector_type: 'embedded',
  imported: false, delegated: false, user_can_sign: true,
};
const user = { id: binding.privyUserId, is_guest: false, linked_accounts: [linkedAuth, linkedWallet] };
const wallet = {
  id: binding.walletId, address: binding.address, owner_id: binding.ownerQuorumId, chain_type: 'ethereum',
  archived_at: null, exported_at: null, imported_at: null, parent_wallet_id: null,
  additional_signers: [],
  policy_ids: ['policy-a', 'policy-b'], automations: [], custody: null, chain: null,
};
const quorum = {
  id: binding.ownerQuorumId, authorization_threshold: 1, user_ids: [binding.privyUserId],
  authorization_keys: [], key_quorum_ids: [],
};
const resolved = {
  principal: { id: principal.id, status: 'ACTIVE', createdAt: '', suspendedAt: null, retiredAt: null },
  provider: 'SUPABASE_AUTH', providerSubject: principal.providerSubject, linkedAt: '',
};
const conflict = { code: 'provider_wallet_conflict' };
const unavailable = { code: 'provider_wallet_unavailable' };
const response = v => new Response(JSON.stringify(v), { status: 200 });

function fixture(options = {}) {
  const calls = [], scopes = [], principals = [];
  const resolver = {
    async resolveActivePrincipal(provider, subject) {
      principals.push([provider, subject]);
      return options.resolve ? options.resolve(principals.length) : resolved;
    },
  };
  const reader = {
    async findVerifiedDevelopmentBindings(scope) {
      scopes.push(scope);
      return options.bindings ? options.bindings(scopes.length) : [binding];
    },
  };
  const transport = async (url, init) => {
    calls.push({ url, init });
    if (options.transport) return options.transport(url, init);
    if (url.endsWith('/v1/users/custom_auth/id')) return response(options.user ?? user);
    if (url.endsWith('/v1/wallets/wallet-1')) return response(options.wallet ?? wallet);
    if (url.endsWith('/v1/key_quorums/quorum-1')) return response(options.quorum ?? quorum);
    throw new Error('unexpected URL');
  };
  return { service: new PrivyCustomerBindingEvidence(config, resolver, reader, transport), calls, scopes, principals };
}
test('server-owned identity, one binding, same read-only credential and same wallet, rechecked before result', async () => {
  const f = fixture();
  const evidence = await f.service.observe(principal);
  assert.deepEqual(f.scopes, Array(2).fill({ principalId: principal.id, supabaseSubject: principal.providerSubject, appId: config.appId }));
  assert.deepEqual(f.principals, Array(2).fill(['SUPABASE_AUTH', principal.providerSubject]));
  assert.deepEqual(f.calls.map(c => [c.url, c.init.method]), [
    ['https://api.privy.io/v1/users/custom_auth/id', 'POST'],
    ['https://api.privy.io/v1/wallets/wallet-1', 'GET'],
    ['https://api.privy.io/v1/key_quorums/quorum-1', 'GET'],
  ]);
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { custom_user_id: principal.providerSubject });
  assert.ok(f.calls.every(({ init }) => init.headers['privy-app-id'] === config.appId &&
    init.headers.authorization === f.calls[0].init.headers.authorization && init.redirect === 'error'));
  assert.equal(evidence.customerOnlyQuorumObserved, true);
  assert.equal(evidence.policyIdentifiersMatched, true);
  for (const key of ['canonical','fundingAuthorized','signingAuthorized','policyContentVerified','durableBindingVerified'])
    assert.equal(evidence[key], false);
  assert.equal('customerCanSign' in evidence, false);
  assert.doesNotMatch(JSON.stringify(evidence), /synthetic-read-only-secret/);
});
for (const value of [null, { ...resolved, principal: { ...resolved.principal, status: 'SUSPENDED' } },
  { ...resolved, providerSubject: principal.id }, { ...resolved, principal: { ...resolved.principal, id: principal.providerSubject } }]) {
  test('inactive or mismatched principal cannot initiate provider read', async () => {
    const f = fixture({ resolve: () => value });
    await assert.rejects(f.service.observe(principal), conflict);
    assert.equal(f.calls.length, 0);
    assert.equal(f.scopes.length, 0);
  });
}
for (const rows of [
  [], [binding, binding], [{ ...binding, principalId: principal.providerSubject }],
  [{ ...binding, supabaseSubject: principal.id }], [{ ...binding, appId: 'other-app' }],
  [{ ...binding, state: 'pending' }], [{ ...binding, environment: 'production' }],
  [{ ...binding, walletId: '../admin' }], [{ ...binding, ownerQuorumId: '../admin' }],
  [{ ...binding, expectedPolicyIds: ['policy-a', 'policy-a'] }], [{ ...binding, expectedPolicyIds: [null] }],
]) {
  test('invalid or ambiguous owned binding rejected before provider lookup', async () => {
    const f = fixture({ bindings: () => rows });
    await assert.rejects(f.service.observe(principal), conflict);
    assert.equal(f.calls.length, 0);
  });
}
test('different provider user is rejected before wallet read', async () => {
  const f = fixture({ user: { ...user, id: 'did:privy:unrelated' } });
  await assert.rejects(f.service.observe(principal), conflict);
  assert.equal(f.calls.length, 1);
});
test('customer-only quorum cannot compensate for absent unilateral customer signing evidence', async () => {
  const f = fixture({ user: { ...user, linked_accounts: [linkedAuth, { ...linkedWallet, user_can_sign: false }] } });
  await assert.rejects(f.service.observe(principal), conflict);
  assert.equal(f.calls.length, 1);
});
test('different provider wallet address is rejected before quorum read', async () => {
  const f = fixture({ wallet: { ...wallet, address: '0x' + 'ab'.repeat(20) } });
  await assert.rejects(f.service.observe(principal), conflict);
  assert.equal(f.calls.length, 2);
});
for (const options of [
  { wallet: { ...wallet, automations: undefined } },
  { wallet: { ...wallet, automations: ['unknown'] } },
  { quorum: { ...quorum, key_quorum_ids: undefined } },
  { quorum: { ...quorum, key_quorum_ids: ['nested'] } },
  { quorum: { ...quorum, user_ids: ['did:privy:other'] } },
  { quorum: { ...quorum, authorization_keys: ['external'] } },
  { wallet: { ...wallet, policy_ids: ['unverified'] } },
]) {
  test('unknown or inconsistent automation, nested quorum, ownership or policy fails closed', async () => {
    const f = fixture(options);
    await assert.rejects(f.service.observe(principal), conflict);
    assert.equal(f.calls.length, 3);
  });
}
test('revoked principal after reads cannot return even noncanonical evidence', async () => {
  const f = fixture({ resolve: n => n === 1 ? resolved : null });
  await assert.rejects(f.service.observe(principal), conflict);
  assert.equal(f.calls.length, 3);
  assert.equal(f.principals.length, 2);
});
test('binding drift during lookup fails closed; ordering of same set is harmless', async () => {
  const drift = fixture({ bindings: n => n === 1 ? [binding] : [{ ...binding, expectedPolicyIds: ['policy-new'] }] });
  await assert.rejects(drift.service.observe(principal), conflict);
  const reordered = fixture({ bindings: n => n === 1 ? [binding] : [{ ...binding, expectedPolicyIds: ['policy-a', 'policy-b'] }] });
  assert.equal((await reordered.service.observe(principal)).fundingAuthorized, false);
});
test('server-owned binding and identity storage failure expose no raw response', async () => {
  for (const options of [{ bindings: () => { throw new Error('private details'); } },
    { resolve: () => { throw new Error('private details'); } }]) {
    const f = fixture(options);
    await assert.rejects(f.service.observe(principal), err => {
      assert.equal(err.code, unavailable.code);
      assert.doesNotMatch(String(err), /private details/);
      return true;
    });
    assert.equal(f.calls.length, 0);
  }
});
