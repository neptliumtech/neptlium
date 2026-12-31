import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderManagementConnectivity } from '../dist/provider-management-connectivity.js';
import { ProviderWriteExecutor } from '../dist/provider-management-write.js';

const principal = { subject: 'verified-operator', environment: 'development', scopes: ['privy.inspect', 'alchemy.inspect', 'privy.policy.create'] };
const privy = { environment: 'development', privy: { appId: 'dev-app', readOnlySecret: 'fixture-only' } };

test('Privy read-only connectivity uses a GET request with authenticated headers', async () => {
  let calls = 0;
  const probe = new ProviderManagementConnectivity(privy, async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.privy.io/v1/wallets');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers['privy-app-id'], 'dev-app');
    assert.match(options.headers.authorization, /^Basic /);
    return { ok: true, body: { cancel: async () => {} } };
  });
  assert.deepEqual(await probe.inspect(principal, 'privy'), { connected: true });
  assert.equal(calls, 1);
});

test('provider probes fail closed on missing configuration, denied scope and provider failure', async () => {
  const unavailable = new ProviderManagementConnectivity({ environment: 'development' }, async () => { throw Error('must not call'); });
  await assert.rejects(unavailable.inspect(principal, 'privy'), /not configured/);
  const denied = new ProviderManagementConnectivity(privy, async () => { throw Error('must not call'); });
  await assert.rejects(denied.inspect({ ...principal, scopes: [] }, 'privy'), /denied/);
  await assert.rejects(denied.inspect({ ...principal, environment: 'production' }, 'privy'), /denied/);
  const rejected = new ProviderManagementConnectivity(privy, async () => ({ ok: false, body: { cancel: async () => {} } }));
  await assert.rejects(rejected.inspect(principal, 'privy'), /verification failed/);
});

test('write executor refuses writes without durable approval', async () => {
  let invoked = 0;
  const executor = new ProviderWriteExecutor('development', {
    claim: async () => false,
    finish: async () => { throw Error('must not finish'); },
  }, { 'privy.policy.create': async () => { invoked++; }, 'alchemy.webhook.configure': async () => { invoked++; } });
  await assert.rejects(executor.execute(principal, 'privy.policy.create', 'request-identifier-123', '{}'), /approval missing/);
  assert.equal(invoked, 0);
});

test('failed provider writes are recorded as uncertain and not reported successful', async () => {
  const outcomes = [];
  const executor = new ProviderWriteExecutor('development', {
    claim: async () => true,
    finish: async (_claim, outcome) => { outcomes.push(outcome); },
  }, { 'privy.policy.create': async () => { throw Error('timeout'); }, 'alchemy.webhook.configure': async () => {} });
  await assert.rejects(executor.execute(principal, 'privy.policy.create', 'request-identifier-123', '{}'), /uncertain/);
  assert.deepEqual(outcomes, ['uncertain']);
});
