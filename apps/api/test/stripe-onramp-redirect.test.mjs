import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { SupabaseSandboxOnrampConsentStore } from '../dist/stripe-onramp-consent.js';
import { SupabaseSandboxOnrampStore } from '../dist/stripe-onramp-sandbox.js';

const owner = '11111111-1111-4111-8111-111111111111';
const intent = '33333333-3333-4333-8333-333333333333';

async function start(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

test('privileged Onramp storage requests refuse 307 redirects without credential forwarding', async () => {
  let alternateRequests = 0;
  let initialRequests = 0;
  const alternate = createServer((_req, res) => {
    alternateRequests++;
    res.writeHead(200, { 'content-type': 'application/json' }).end('[]');
  });
  let initial;
  try {
    const target = await start(alternate);
    initial = createServer((req, res) => {
      initialRequests++;
      req.resume();
      res.writeHead(307, { location: target + '/redirected' }).end();
    });
    const origin = await start(initial);
    // Synthetic credential only. No external provider or real secret.
    const consent = new SupabaseSandboxOnrampConsentStore(origin, 'sb_secret_fixture');
    const store = new SupabaseSandboxOnrampStore(origin, 'sb_secret_fixture');
    for (const call of [
      () => consent.find(owner, intent),
      () => store.reserve(owner, intent, '0x' + '12'.repeat(20)),
      () => store.bind(owner, intent, 'cos_fixture'),
      () => store.findBound(owner, intent),
    ]) {
      await assert.rejects(call());
    }
    assert.equal(initialRequests, 4);
    assert.equal(alternateRequests, 0);
  } finally {
    if (initial?.listening) await new Promise((resolve) => initial.close(resolve));
    if (alternate.listening) await new Promise((resolve) => alternate.close(resolve));
  }
});
