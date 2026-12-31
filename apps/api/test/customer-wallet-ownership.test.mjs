import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { CustomerWalletOwnership } from '../dist/customer-wallet-ownership.js';

function fixture() {
  const customer = privateKeyToAccount(generatePrivateKey());
  const attacker = privateKeyToAccount(generatePrivateKey());
  const subject = 'test-subject-1';
  let now = Date.parse('2026-12-16T12:00:00Z');
  let active = true;
  const attestation = {
    provider: 'fixture-provider', providerWalletId: 'fixture-wallet-1',
    supabaseSubject: subject, environment: 'TEST', chainId: 84532,
    address: customer.address, accountType: 'EOA',
    customerCanSign: true, delegated: false, imported: false,
  };
  const resolver = {
    async resolveActivePrincipal(provider, providerSubject) {
      return !active ? null : { provider, providerSubject, principal: {
        id: providerSubject === subject ? 'principal-1' : 'principal-2', status: 'ACTIVE',
      } };
    },
  };
  const provider = { id: attestation.provider, async findCustomerWallet() { return { ...attestation }; } };
  const challenges = new Map();
  const consumed = new Set();
  const bindings = new Map();
  // Test double only. Production requires a durable, transactional store.
  const store = {
    async issue(challenge) { challenges.set(challenge.id, { ...challenge }); },
    async find(id) { return challenges.get(id) || null; },
    async consumeAndBind({ challenge, authenticatedSubject, proofDigest }) {
      if (!active || authenticatedSubject !== subject) return 'INACTIVE';
      if (consumed.has(challenge.id)) return 'CONSUMED';
      if (now >= Date.parse(challenge.expiresAt)) return 'EXPIRED';
      if (JSON.stringify(challenges.get(challenge.id)) !== JSON.stringify(challenge)) return 'CONFLICT';
      if (bindings.has(challenge.address)) return 'CONFLICT';
      assert.match(proofDigest, /^[a-f0-9]{64}$/);
      consumed.add(challenge.id);
      bindings.set(challenge.address, challenge.principalId);
      return 'BOUND';
    },
  };
  const service = new CustomerWalletOwnership(resolver, provider, store, () => new Date(now));
  return { service, customer, attacker, subject, attestation, store, resolver, bindings, challenges,
    advance(ms) { now += ms; }, deactivate() { active = false; } };
}

test('customer proof binds the server-attested address only once; no ledger operation', async () => {
  const f = fixture();
  const c = await f.service.issue(f.subject);
  const signature = await f.customer.signMessage({ message: c.message });
  const result = await f.service.confirm(f.subject, c.id, signature);
  assert.deepEqual(result, { address: f.customer.address.toLowerCase(), chainId: 84532,
    environment: 'TEST', ownershipVerified: true });
  await assert.rejects(f.service.confirm(f.subject, c.id, signature), /not committed/);
  assert.equal(f.bindings.size, 1);
});

test('concurrent replay results in one successful binding', async () => {
  const f = fixture();
  const c = await f.service.issue(f.subject);
  const signature = await f.customer.signMessage({ message: c.message });
  const results = await Promise.allSettled([
    f.service.confirm(f.subject, c.id, signature), f.service.confirm(f.subject, c.id, signature),
  ]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(f.bindings.size, 1);
});

test('wrong signer, cross-user access, modified message and expired challenge cannot bind', async () => {
  const f = fixture();
  const c = await f.service.issue(f.subject);
  const valid = await f.customer.signMessage({ message: c.message });
  await assert.rejects(f.service.confirm('other-subject', c.id, valid));
  await assert.rejects(f.service.confirm(f.subject, c.id, await f.attacker.signMessage({ message: c.message })));
  await assert.rejects(f.service.confirm(f.subject, c.id,
    await f.customer.signMessage({ message: c.message.replace('84532', '8453') })));
  f.advance(300_000);
  await assert.rejects(f.service.confirm(f.subject, c.id, valid), /expired/);
  assert.equal(f.bindings.size, 0);
});

test('provider attestation must be exact and customer-controlled; no live or smart-account fallback', async () => {
  for (const override of [
    { supabaseSubject: 'other-user' }, { provider: 'other-provider' },
    { environment: 'LIVE' }, { chainId: 8453 }, { delegated: true },
    { imported: true }, { customerCanSign: false }, { customerCanSign: undefined },
    { accountType: 'SMART_ACCOUNT' }, { address: '0x0000000000000000000000000000000000000000' },
    { providerWalletId: 'injected\nfield' }, { providerWalletId: undefined }, { address: null },
  ]) {
    const f = fixture();
    Object.assign(f.attestation, override);
    await assert.rejects(f.service.issue(f.subject));
    assert.equal(f.challenges.size, 0);
  }
});

test('fresh provider lookup and active principal check prevent changed ownership', async () => {
  const f = fixture();
  const c = await f.service.issue(f.subject);
  const signature = await f.customer.signMessage({ message: c.message });
  f.attestation.providerWalletId = 'changed-wallet';
  await assert.rejects(f.service.confirm(f.subject, c.id, signature));
  f.attestation.providerWalletId = 'fixture-wallet-1';
  f.deactivate();
  await assert.rejects(f.service.confirm(f.subject, c.id, signature));
  assert.equal(f.bindings.size, 0);
});

test('missing provider fails closed and does not persist a challenge', async () => {
  const f = fixture();
  const service = new CustomerWalletOwnership(f.resolver, null, f.store);
  await assert.rejects(service.issue(f.subject), /unavailable/);
  assert.equal(f.challenges.size, 0);
});

test('tampered storage binding, malformed signature and challenge id are rejected', async () => {
  const f = fixture();
  const c = await f.service.issue(f.subject);
  const signature = await f.customer.signMessage({ message: c.message });
  await assert.rejects(f.service.confirm(f.subject, c.id, '0x123'));
  await assert.rejects(f.service.confirm(f.subject, 'wrong-id', signature));
  f.challenges.get(c.id).principalId = 'principal-2';
  await assert.rejects(f.service.confirm(f.subject, c.id, signature));
  assert.equal(f.bindings.size, 0);
});
