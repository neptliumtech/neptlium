import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderManagementConnectivity } from '../dist/provider-management-connectivity.js';
import { ProviderWriteExecutor } from '../dist/provider-management-write.js';

const operator = { subject: 'production-operator', environment: 'production', scopes: ['privy.inspect', 'alchemy.inspect', 'privy.policy.create'] };
const requestId = 'production-write-0002';

test('production Privy probe does not leak credentials in provider errors', async () => {
  const secret = 'fixture-secret-never-log';
  const probe = new ProviderManagementConnectivity({
    environment: 'production', privy: { appId: 'fixture-production-app', readOnlySecret: secret },
  }, async () => { throw new Error('provider rejected ' + secret); });
  await assert.rejects(probe.inspect(operator, 'privy'), (error) => {
    assert.equal(error.message, 'Provider connectivity verification failed');
    assert.doesNotMatch(error.message, /fixture-secret-never-log/);
    return true;
  });
});

test('production Alchemy probe denies cross-environment scope before HTTP request', async () => {
  let calls = 0;
  const probe = new ProviderManagementConnectivity({
    environment: 'production', alchemy: { token: 'fixture-token', webhookId: 'fixture-webhook' },
  }, async () => { calls++; throw Error('unexpected request'); });
  await assert.rejects(probe.inspect({ ...operator, environment: 'development' }, 'alchemy'), /denied/);
  assert.equal(calls, 0);
});

test('production provider failure records uncertain outcome and prevents success claim', async () => {
  const outcomes = [];
  let invocations = 0;
  const executor = new ProviderWriteExecutor('production', {
    claim: async (claim) => {
      assert.equal(claim.environment, 'production');
      assert.equal(claim.subject, operator.subject);
      return true;
    },
    finish: async (_claim, outcome) => { outcomes.push(outcome); },
  }, {
    'privy.policy.create': async () => { invocations++; throw Error('provider timeout'); },
    'alchemy.webhook.configure': async () => { throw Error('unexpected adapter'); },
  });
  await assert.rejects(executor.execute(operator, 'privy.policy.create', requestId, '{}'), /outcome uncertain/);
  assert.equal(invocations, 1);
  assert.deepEqual(outcomes, ['uncertain']);
});
