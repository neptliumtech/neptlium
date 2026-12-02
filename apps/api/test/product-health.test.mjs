import assert from 'node:assert/strict';
import test from 'node:test';
import { probeProductSurfaces } from '../dist/product-health.js';

test('product health probes exactly the eight fixed Neptlium domains', async () => {
  const calls = [];
  const results = await probeProductSurfaces(async (url, init) => {
    calls.push({ url, init });
    return new Response(null, { status: 200 });
  });

  assert.equal(results.length, 8);
  assert.equal(calls.length, 8);
  assert.deepEqual(results.map((item) => item.id), [
    'web', 'capital', 'pay', 'treasury', 'api', 'admin', 'docs', 'status',
  ]);
  for (const call of calls) {
    assert.equal(call.init.method, 'GET');
    assert.equal(call.init.redirect, 'manual');
    assert.ok(call.init.signal instanceof AbortSignal);
    assert.match(call.url, /^https:\/\//);
  }
  assert.ok(results.every((item) => item.state === 'REACHABLE' && item.http_status === 200));
});

test('product health distinguishes HTTP failure from network failure without leaking exception details', async () => {
  let index = 0;
  const results = await probeProductSurfaces(async () => {
    index += 1;
    if (index === 1) return new Response(null, { status: 503 });
    if (index === 2) throw new Error('private network diagnostic');
    return new Response(null, { status: 204 });
  });

  assert.equal(results[0].state, 'UNREACHABLE');
  assert.equal(results[0].http_status, 503);
  assert.equal(results[0].failure_code, null);
  assert.equal(results[1].state, 'UNREACHABLE');
  assert.equal(results[1].http_status, null);
  assert.equal(results[1].failure_code, 'network_error');
  assert.equal(JSON.stringify(results).includes('private network diagnostic'), false);
  assert.ok(results.slice(2).every((item) => item.state === 'REACHABLE'));
});
