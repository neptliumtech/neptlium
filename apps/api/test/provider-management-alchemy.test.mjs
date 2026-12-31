import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderManagementConnectivity } from '../dist/provider-management-connectivity.js';

const principal = { subject: 'verified-operator', environment: 'development', scopes: ['alchemy.inspect'] };
const config = { environment: 'development', alchemy: { token: 'fixture-token', webhookId: 'fixture-webhook' } };

test('Alchemy probe is a read-only authenticated GET scoped to configured webhook', async () => {
  let requests = 0;
  const probe = new ProviderManagementConnectivity(config, async (url, options) => {
    requests++;
    const target = new URL(url);
    assert.equal(target.origin, 'https://dashboard.alchemy.com');
    assert.equal(target.pathname, '/api/webhook-addresses');
    assert.equal(target.searchParams.get('webhook_id'), 'fixture-webhook');
    assert.equal(target.searchParams.get('limit'), '1');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers['X-Alchemy-Token'], 'fixture-token');
    assert.equal(options.redirect, 'error');
    return { ok: true, body: { cancel: async () => {} } };
  });
  assert.deepEqual(await probe.inspect(principal, 'alchemy'), { connected: true });
  assert.equal(requests, 1);
});

test('Alchemy probe rejects missing webhook configuration without making a request', async () => {
  let requests = 0;
  const probe = new ProviderManagementConnectivity({
    environment: 'development', alchemy: { token: 'fixture-token', webhookId: '' },
  }, async () => { requests++; throw Error('unexpected request'); });
  await assert.rejects(probe.inspect(principal, 'alchemy'), /not configured/);
  assert.equal(requests, 0);
});

test('Alchemy probe fails closed on denied authorization and unsuccessful provider response', async () => {
  let requests = 0;
  const probe = new ProviderManagementConnectivity(config, async () => {
    requests++;
    return { ok: false, body: { cancel: async () => {} } };
  });
  await assert.rejects(probe.inspect({ ...principal, scopes: [] }, 'alchemy'), /denied/);
  await assert.rejects(probe.inspect({ ...principal, environment: 'production' }, 'alchemy'), /denied/);
  assert.equal(requests, 0);
  await assert.rejects(probe.inspect(principal, 'alchemy'), /verification failed/);
  assert.equal(requests, 1);
});
