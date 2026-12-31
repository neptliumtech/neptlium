import test from 'node:test';
import assert from 'node:assert/strict';
import { ProductionBaseRpcProbe } from '../dist/provider-management-base-rpc.js';
const principal = { subject: 'operator', environment: 'production', scopes: ['alchemy.inspect'] };
const key = 'fixture-key-only';
const reply = (id, result) => new Response(JSON.stringify({ jsonrpc: '2.0', id, result }));

test('production probe verifies Base chain and block without webhook', async () => {
  const methods = [];
  const probe = new ProductionBaseRpcProbe(key, async (url, options) => {
    assert.equal(url, 'https://base-mainnet.g.alchemy.com/v2/' + key);
    assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    methods.push(body.method);
    return reply(body.id, body.method === 'eth_chainId' ? '0x2105' : '0x123');
  });
  assert.deepEqual(await probe.inspect(principal), { connected: true, chainId: 8453, blockNumber: '0x123' });
  assert.deepEqual(methods, ['eth_chainId', 'eth_blockNumber']);
});

test('denied scope and environment never reach RPC', async () => {
  let calls = 0;
  const probe = new ProductionBaseRpcProbe(key, async () => { calls++; throw Error('unexpected'); });
  await assert.rejects(probe.inspect({ ...principal, environment: 'development' }), /denied/);
  await assert.rejects(probe.inspect({ ...principal, scopes: [] }), /denied/);
  assert.equal(calls, 0);
});

test('wrong chain, malformed response and provider failure fail closed', async () => {
  for (const request of [
    async () => reply(1, '0x1'),
    async () => reply(9, '0x2105'),
    async () => { throw Error(key); },
    async () => new Response('', { status: 401 }),
    async (_url, options) => { const { id } = JSON.parse(options.body); return reply(id, id === 1 ? '0x2105' : 'invalid'); },
  ]) {
    await assert.rejects(new ProductionBaseRpcProbe(key, request).inspect(principal), { message: 'Production Base RPC verification failed' });
  }
});
