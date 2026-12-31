import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderWriteExecutor } from '../dist/provider-management-write.js';

const principal = { subject: 'verified-operator', environment: 'development', scopes: ['privy.policy.create'] };
const requestId = 'provider-request-0001';

function executor(journal, invoke) {
  return new ProviderWriteExecutor('development', journal, {
    'privy.policy.create': invoke,
    'alchemy.webhook.configure': async () => { throw Error('unexpected adapter'); },
  });
}

test('approved write binds the subject, operation, environment and SHA-256 payload digest', async () => {
  let observed;
  const outcomes = [];
  let invocations = 0;
  const writer = executor({
    claim: async (claim) => { observed = claim; return true; },
    finish: async (claim, outcome) => { outcomes.push({ claim, outcome }); },
  }, async (payload) => { invocations++; assert.equal(payload, '{"fixture":true}'); });
  await writer.execute(principal, 'privy.policy.create', requestId, '{"fixture":true}');
  assert.equal(observed.subject, principal.subject);
  assert.equal(observed.environment, 'development');
  assert.equal(observed.operation, 'privy.policy.create');
  assert.equal(observed.requestId, requestId);
  assert.match(observed.payloadDigest, /^[0-9a-f]{64}$/);
  assert.equal(invocations, 1);
  assert.deepEqual(outcomes, [{ claim: observed, outcome: 'succeeded' }]);
});

test('invalid request IDs, oversized payloads and missing scope cannot reach approval or provider', async () => {
  let claims = 0;
  let invokes = 0;
  const writer = executor({
    claim: async () => { claims++; return true; },
    finish: async () => {},
  }, async () => { invokes++; });
  await assert.rejects(writer.execute(principal, 'privy.policy.create', 'short', '{}'), /Invalid provider write request/);
  await assert.rejects(writer.execute(principal, 'privy.policy.create', requestId, 'x'.repeat(16385)), /Invalid provider write request/);
  await assert.rejects(writer.execute({ ...principal, scopes: [] }, 'privy.policy.create', requestId, '{}'), /denied/);
  await assert.rejects(writer.execute({ ...principal, environment: 'production' }, 'privy.policy.create', requestId, '{}'), /denied/);
  assert.equal(claims, 0);
  assert.equal(invokes, 0);
});

test('approval storage failure does not invoke provider adapter', async () => {
  let invokes = 0;
  const writer = executor({
    claim: async () => { throw Error('journal unavailable'); },
    finish: async () => { throw Error('unexpected finish'); },
  }, async () => { invokes++; });
  await assert.rejects(writer.execute(principal, 'privy.policy.create', requestId, '{}'), /journal unavailable/);
  assert.equal(invokes, 0);
});
