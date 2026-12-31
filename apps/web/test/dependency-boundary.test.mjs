import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import config from '../next.config.mjs';

test('public runtime dependency boundary requires deliberate review for expansion', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(manifest.dependencies).sort(), ['@neptlium/ui','clsx','lucide-react','next','react','react-dom','tailwind-merge'].sort());
});

test('existing public security header contract remains intact', async () => {
  assert.equal(config.poweredByHeader, false);
  const rules = await config.headers();
  const headers = new Map(rules.find(rule => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]));
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()');
});
