import assert from 'node:assert/strict';
import test from 'node:test';
import config from '../next.config.mjs';

test('public Web explicitly denies external framing and object embedding', async () => {
  const rules = await config.headers();
  const all = rules.find(({ source }) => source === '/(.*)');
  assert.ok(all, 'security headers must apply site-wide');
  const headers = Object.fromEntries(all.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(headers['x-frame-options'], 'DENY');
  const directives = headers['content-security-policy'].split(';').map((part) => part.trim());
  assert.ok(directives.includes("frame-ancestors 'none'"));
  assert.ok(directives.includes("object-src 'none'"));
  assert.ok(directives.includes("base-uri 'self'"));
  assert.equal(headers['x-content-type-options'], 'nosniff');
});
