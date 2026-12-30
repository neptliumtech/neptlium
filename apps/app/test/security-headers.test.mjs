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

test('Privy candidate is report-only and retains restrictive directives', async () => {
  const rules = await config.headers();
  const headers = Object.fromEntries(rules.find(r => r.source === '/:path*').headers.map(({key,value}) => [key.toLowerCase(),value]));
  const entries = headers['content-security-policy-report-only'].split(';')
    .map(part => part.trim().split(/\s+/))
    .map(([name, ...values]) => [name.toLowerCase(), values]);
  const directives = Object.fromEntries(entries);
  assert.equal(Object.keys(directives).length, entries.length, 'duplicate CSP directive');
  assert.deepEqual(directives, {
  "default-src": [
    "'self'"
  ],
  "script-src": [
    "'self'",
    "https://challenges.cloudflare.com"
  ],
  "style-src": [
    "'self'",
    "'unsafe-inline'"
  ],
  "img-src": [
    "'self'",
    "data:",
    "blob:"
  ],
  "font-src": [
    "'self'"
  ],
  "object-src": [
    "'none'"
  ],
  "base-uri": [
    "'self'"
  ],
  "form-action": [
    "'self'"
  ],
  "frame-ancestors": [
    "'none'"
  ],
  "child-src": [
    "https://auth.privy.io",
    "https://verify.walletconnect.com",
    "https://verify.walletconnect.org"
  ],
  "frame-src": [
    "https://auth.privy.io",
    "https://verify.walletconnect.com",
    "https://verify.walletconnect.org",
    "https://challenges.cloudflare.com"
  ],
  "connect-src": [
    "'self'",
    "https://auth.privy.io",
    "wss://relay.walletconnect.com",
    "wss://relay.walletconnect.org",
    "wss://www.walletlink.org",
    "https://*.rpc.privy.systems",
    "https://explorer-api.walletconnect.com",
    "https://api.neptlium.com"
  ],
  "worker-src": [
    "'self'"
  ],
  "manifest-src": [
    "'self'"
  ]
});
  assert.equal(headers['content-security-policy'], "frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
});
