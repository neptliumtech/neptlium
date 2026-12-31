import { observePrivyDevelopmentPolicyEvidence } from '../dist/privy-wallet-observation.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyPrivyCustomerQuorumEvidence, verifyPrivyPolicyEvidence } from '../dist/privy-customer-quorum-evidence.js';

const scope = { environment: 'development', appId: 'test-app' };
const principal = {
  id: '12345678-1234-4123-8123-123456789012',
  provider: 'SUPABASE_AUTH', providerSubject: '87654321-1234-4123-8123-123456789012',
  assuranceLevel: 'aal2',
};
const binding = {
  environment: 'development', state: 'verified', principalId: principal.id,
  supabaseSubject: principal.providerSubject, appId: scope.appId,
  privyUserId: 'did:privy:test-user', walletId: 'test-wallet',
  ownerQuorumId: 'test-quorum', address: '0x' + 'ab'.repeat(20),
  expectedPolicyIds: ['policy-a', 'policy-b'],
};
const wallet = {
  id: binding.walletId, owner_id: binding.ownerQuorumId, chain_type: 'ethereum',
  address: binding.address, archived_at: null, exported_at: null, imported_at: null,
  parent_wallet_id: null, additional_signers: [], policy_ids: ['policy-b', 'policy-a'],
  authorization_threshold: 1, automations: [], custody: null, chain: null,
  entity: { type: 'user', id: binding.privyUserId },
};
const quorum = {
  id: binding.ownerQuorumId, authorization_threshold: 1,
  user_ids: [binding.privyUserId], authorization_keys: [], key_quorum_ids: [],
};
const check = (options = {}) => verifyPrivyCustomerQuorumEvidence(
  options.scope ?? scope, options.principal ?? principal, options.binding ?? binding,
  options.wallet ?? wallet, options.quorum ?? quorum,
);
const rejected = (options, code = 'provider_wallet_conflict') =>
  assert.throws(() => check(options), { code });

test('observes exactly one customer-only quorum with matched policy identifiers, never financial authority', () => {
  const evidence = check({ wallet: { ...wallet, display_name: 'irrelevant provider name' } });
  assert.deepEqual(evidence, {
    provider: 'privy', environment: 'development', principalId: principal.id,
    appId: scope.appId, walletId: binding.walletId, ownerQuorumId: binding.ownerQuorumId,
    privyUserId: binding.privyUserId, customerOnlyQuorumObserved: true,
    policyIdentifiersMatched: true, policyContentVerified: false, durableBindingVerified: false,
    signingAuthorized: false, fundingAuthorized: false, canonical: false,
  });
});
test('accepts documented optional fields omitted; empty matched policies do not grant authority', () => {
  const optional = { ...wallet };
  for (const key of ['entity', 'chain', 'custody', 'authorization_threshold', 'automations']) delete optional[key];
  const minimal = { ...quorum };
  delete minimal.key_quorum_ids;
  const evidence = check({ wallet: { ...optional, policy_ids: [] }, quorum: minimal,
    binding: { ...binding, expectedPolicyIds: [] } });
  assert.equal(evidence.policyContentVerified, false);
  assert.equal(evidence.fundingAuthorized, false);
});
test('compares EVM hex case without changing the bound address', () => {
  assert.equal(check({ wallet: { ...wallet, address: '0x' + 'AB'.repeat(20) } }).customerOnlyQuorumObserved, true);
});
for (const [name, patch] of [
  ['cross principal', { principalId: '11111111-1111-4111-8111-111111111111' }],
  ['cross subject', { supabaseSubject: '11111111-1111-4111-8111-111111111111' }],
  ['cross app', { appId: 'other-app' }], ['unverified', { state: 'pending' }],
  ['malformed user DID', { privyUserId: 'other-user' }], ['malformed quorum id', { ownerQuorumId: '../other' }],
  ['zero address', { address: '0x' + '0'.repeat(40) }],
  ['duplicate bound policy', { expectedPolicyIds: ['policy-a', 'policy-a'] }],
  ['malformed bound policy', { expectedPolicyIds: ['policy-a', 42] }],
  ['missing bound policies', { expectedPolicyIds: undefined }],
  ['sparse bound policies', { expectedPolicyIds: Array(1) }],
]) test('rejects binding: ' + name, () => rejected({ binding: { ...binding, ...patch } }));
test('rejects cross environment in either input and foreign identity provider', () => {
  rejected({ scope: { ...scope, environment: 'production' } }, 'provider_environment_mismatch');
  rejected({ binding: { ...binding, environment: 'production' } }, 'provider_environment_mismatch');
  rejected({ principal: { ...principal, provider: 'PRIVY' } });
  rejected({ scope: { ...scope, appId: 'other-app' } });
});
for (const [name, patch] of [
  ['different wallet', { id: 'other-wallet' }], ['different owner', { owner_id: 'other-quorum' }],
  ['wrong address', { address: '0x' + 'cd'.repeat(20) }], ['wrong chain', { chain_type: 'solana' }],
  ['archived', { archived_at: 123 }], ['exported', { exported_at: 123 }], ['imported', { imported_at: 123 }],
  ['unknown lifecycle', { archived_at: undefined }], ['derived wallet', { parent_wallet_id: 'parent' }],
  ['delegated signer', { additional_signers: [{ signer_id: 'server-key' }] }],
  ['missing signer state', { additional_signers: undefined }], ['automation', { automations: [{ id: 'auto' }] }],
  ['unknown automation state', { automations: null }], ['custodian', { custody: { id: 'custodian' } }],
  ['custodial chain', { chain: 'base' }], ['different wallet threshold', { authorization_threshold: 2 }],
  ['different policies', { policy_ids: ['policy-a', 'other'] }], ['removed policy', { policy_ids: ['policy-a'] }],
  ['added policy', { policy_ids: ['policy-a', 'policy-b', 'policy-c'] }],
  ['duplicate policies', { policy_ids: ['policy-a', 'policy-a'] }],
  ['unknown policy state', { policy_ids: undefined }], ['sparse policies', { policy_ids: Array(1) }], ['organization attribution', { entity: { type: 'organization', id: 'org' } }],
  ['different user attribution', { entity: { type: 'user', id: 'did:privy:other' } }],
  ['ambiguous entity format', { entity: { type: 'user', id: 'test-user' } }],
]) test('rejects wallet: ' + name, () => rejected({ wallet: { ...wallet, ...patch } }));
for (const [name, patch] of [
  ['different id', { id: 'other-quorum' }], ['missing threshold', { authorization_threshold: undefined }],
  ['null threshold', { authorization_threshold: null }], ['zero threshold', { authorization_threshold: 0 }],
  ['higher threshold', { authorization_threshold: 2 }], ['string threshold', { authorization_threshold: '1' }],
  ['different user', { user_ids: ['did:privy:other'] }], ['two users', { user_ids: [binding.privyUserId, 'did:privy:other'] }],
  ['duplicate user', { user_ids: [binding.privyUserId, binding.privyUserId] }], ['no user', { user_ids: [] }],
  ['unknown users', { user_ids: null }], ['external key', { authorization_keys: [{ public_key: 'server-key' }] }],
  ['unknown external keys', { authorization_keys: undefined }], ['nested quorum', { key_quorum_ids: ['other-quorum'] }],
  ['unknown nested quorum', { key_quorum_ids: null }],
]) test('rejects quorum: ' + name, () => rejected({ quorum: { ...quorum, ...patch } }));
test('malformed provider responses fail closed and disclose no raw provider payload', () => {
  for (const input of [null, 42, [], 'redacted-provider-payload']) {
    for (const [w, q] of [[input, quorum], [wallet, input]]) {
      assert.throws(() => verifyPrivyCustomerQuorumEvidence(scope, principal, binding, w, q),
        error => error.code === 'provider_response_invalid' && !error.message.includes('redacted-provider-payload'));
    }
  }
});

const snapshots = binding.expectedPolicyIds.map(id => ({
  id, version: '1.0', chain_type: 'ethereum', owner_id: null, name: id, created_at: 1741833088894,
  rules: [{
    id: 'rule-1', name: 'Destination', method: 'eth_sendTransaction', action: 'ALLOW',
    conditions: [{ field_source: 'ethereum_transaction', field: 'to', operator: 'eq', value: binding.address }],
  }],
}));
const policies = (responses, approved = snapshots, owner = quorum) =>
  verifyPrivyPolicyEvidence(scope, principal, binding, wallet, owner, approved, responses);

test('compares complete policies by ID without elevating wallet authority', () => {
  const result = policies(structuredClone(snapshots).reverse());
  assert.equal(result.policyContentVerified, true);
  assert.equal(result.signingAuthorized, false);
  assert.equal(result.fundingAuthorized, false);
  assert.equal(result.canonical, false);
  assert.equal(result.durableBindingVerified, false);
  assert.throws(() => policies(snapshots, snapshots, { ...quorum, authorization_keys: [{}] }));
});

test('rejects policy drift, missing coverage and malformed approvals', () => {
  for (const change of [
    list => list.pop(),
    list => { list[1] = list[0]; },
    ([policy]) => { policy.owner_id = 'other'; },
    ([policy]) => { policy.rules[0].action = 'DENY'; },
    ([policy]) => { policy.rules[0].method = 'personal_sign'; },
    ([policy]) => { policy.rules[0].conditions[0].value = 'other'; },
    ([policy]) => { policy.rules[0].conditions = []; },
    ([policy]) => { policy.rules[0].new_field = true; },
  ]) {
    const responses = structuredClone(snapshots);
    change(responses);
    assert.throws(() => policies(responses), { code: 'provider_wallet_conflict' });
  }
  const invalid = structuredClone(snapshots);
  invalid[0].rules = [];
  assert.throws(() => policies(invalid, invalid), { code: 'provider_wallet_conflict' });
});

const credentials = { ...scope, readOnlyAppSecret: 'fixture-only' };
function reader(replies, onRead = () => {}) {
  const calls = [];
  return {
    calls,
    request: async (url, init) => {
      calls.push({ url, init });
      onRead();
      const reply = replies.shift();
      return reply instanceof Response ? reply : Response.json(reply);
    },
  };
}
const customer = { id: binding.privyUserId, is_guest: false };

test('uses one authenticated read scope and pinned identities throughout policy observation', async () => {
  const config = { ...credentials };
  const expected = structuredClone(binding);
  const { calls, request } = reader([customer, wallet, quorum, ...snapshots], () => {
    config.appId = 'other';
    expected.expectedPolicyIds[0] = 'other';
  });
  const evidence = await observePrivyDevelopmentPolicyEvidence(config, principal, expected, snapshots, request);
  assert.equal(evidence.policyContentVerified, true);
  assert.equal(evidence.signingAuthorized, false);
  assert.equal(evidence.canonical, false);
  assert.deepEqual(calls.map(call => call.url), [
    'users/custom_auth/id', 'wallets/test-wallet', 'key_quorums/test-quorum',
    'policies/policy-a', 'policies/policy-b',
  ].map(path => 'https://api.privy.io/v1/' + path));
  assert.deepEqual(calls.map(call => call.init.method), ['POST', 'GET', 'GET', 'GET', 'GET']);
  for (const { init } of calls) {
    assert.equal(init.headers['privy-app-id'], scope.appId);
    assert.equal(init.headers.authorization, 'Basic ' + Buffer.from('test-app:fixture-only').toString('base64'));
    assert.equal(init.redirect, 'error');
    assert.equal(init.cache, 'no-store');
  }
  assert.doesNotMatch(JSON.stringify(evidence), /fixture-only|eth_sendTransaction/);
});

test('refuses mismatched scope or unsafe identifiers before provider contact', async () => {
  const { calls, request } = reader([]);
  for (const patch of [
    { environment: 'production' }, { appId: 'other' }, { expectedPolicyIds: ['../other', 'a'] },
    { expectedPolicyIds: ['a', 'a'] }, { ownerQuorumId: ['invalid'] },
  ]) {
    await assert.rejects(observePrivyDevelopmentPolicyEvidence(
      credentials, principal, { ...binding, ...patch }, snapshots, request,
    ));
  }
  assert.equal(calls.length, 0);
});

test('fails closed on changed ownership, swapped response IDs, drift and partial reads', async () => {
  for (const replies of [
    [{ ...quorum, user_ids: [] }],
    [quorum, snapshots[1], snapshots[0]],
    [quorum, snapshots[0], { ...snapshots[1], owner_id: 'other' }],
    [quorum, snapshots[0], new Response('private-response', { status: 503 })],
  ]) {
    const { request } = reader([customer, wallet, ...replies]);
    await assert.rejects(observePrivyDevelopmentPolicyEvidence(credentials, principal, binding, snapshots, request),
      error => ['provider_wallet_conflict', 'provider_unavailable'].includes(error.code) &&
        !error.message.includes('private-response'));
  }
});
