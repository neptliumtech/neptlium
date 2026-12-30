import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../next.config.mjs';

test('all App routes deny external framing and plugin objects', async () => {
  const rules = await config.headers();
  const rule = rules.find((entry) => entry.source === '/:path*');
  assert.ok(rule);
  const headers = Object.fromEntries(rule.headers.map(({key,value}) => [key.toLowerCase(),value]));
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['content-security-policy'], "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
});
