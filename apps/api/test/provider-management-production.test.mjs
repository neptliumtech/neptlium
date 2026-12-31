import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderManagementConnectivity } from '../dist/provider-management-connectivity.js';
import { ProviderWriteExecutor } from '../dist/provider-management-write.js';

const production = { subject: 'verified-production-operator', environment: 'production', scopes: ['privy.inspect', 'alchemy.inspect', 'privy.policy.create'] };
const requestId = 'production-approval-0001';

test('production Privy connectivity uses production configuration and read-only GET', async () => {
  let count = 0;
  const probe = new ProviderManagementConnectivity({
    environment: 'production',
    privy: { appId: 'production-fixture-app', readOnlySecret: 'non-secret-fixture' },
  }, async (url, options) => {
    count++;
    assert.equal(url, 'https://api.privy.io/v1/wallets');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers['privy-app-id'], 'production-fixture-app');
    return { ok: true, body: { cancel: async () => {} } };
  });
  assert.deepEqual(await probe.inspect(production, 'privy'), { connected: true });
  assert.equal(count, 1);
});

test('production Alchemy probe refuses missing webhook configuration without network access', async () => {
  let count = 0;
  const probe = new ProviderManagementConnectivity({
    environment: 'production', alchemy: { token: 'non-secret-fixture', webhookId: '' },
  }, async () => { count++; throw Error('unexpected network access'); });
  await assert.rejects(probe.inspect(production, 'alchemy'), /not configured/);
  assert.equal(count, 0);
});

test('development principal cannot inspect production providers', async () => {
  let count = 0;
  const probe = new ProviderManagementConnectivity({
    environment: 'production', privy: { appId: 'production-fixture-app', readOnlySecret: 'non-secret-fixture' },
  }, async () => { count++; throw Error('unexpected network access'); });
  await assert.rejects(probe.inspect({ ...production, environment: 'development' }, 'privy'), /denied/);
  assert.equal(count, 0);
});

test('production write cannot invoke provider without consumed durable approval', async () => {
  let invoked = 0;
  const executor = new ProviderWriteExecutor('production', {
    claim: async () => false,
    finish: async () => { throw Error('unexpected finish'); },
  }, {
    'privy.policy.create': async () => { invoked++; },
    'alchemy.webhook.configure': async () => { invoked++; },
  });
  await assert.rejects(executor.execute(production, 'privy.policy.create', requestId, '{}'), /approval missing/);
  assert.equal(invoked, 0);
});

test('development operator cannot claim production write approval', async () => {
  let claimed = 0;
  const executor = new ProviderWriteExecutor('production', {
    claim: async () => { claimed++; return true; },
    finish: async () => {},
  }, {
    'privy.policy.create': async () => {},
    'alchemy.webhook.configure': async () => {},
  });
  await assert.rejects(executor.execute({ ...production, environment: 'development' }, 'privy.policy.create', requestId, '{}'), /denied/);
  assert.equal(claimed, 0);
});
