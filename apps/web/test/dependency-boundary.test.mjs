import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import config from '../next.config.mjs';

test('public runtime dependency boundary requires deliberate review for expansion', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(manifest.dependencies).sort(), ['@neptlium/ui','clsx','lucide-react','next','react','react-dom','tailwind-merge','web-vitals'].sort());
  assert.equal(manifest.devDependencies['@next/bundle-analyzer'], manifest.dependencies.next);
  assert.ok(manifest.devDependencies['@axe-core/playwright']);
  assert.equal(manifest.devDependencies['web-vitals'], undefined);
});

test('existing public security header contract remains intact', async () => {
  assert.equal(config.poweredByHeader, false);
  const rules = await config.headers();
  const headers = new Map(rules.find(rule => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]));
  assert.equal(headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()');
});

test('local vitals report only metric names and values during development', () => {
  const source = readFileSync(new URL('../instrumentation-client.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(process.env.NODE_ENV === 'development'\) \{\s*void import\('web-vitals'\)/);
  for (const name of ['CLS', 'INP', 'LCP']) assert.ok(source.includes('on' + name + '(report)'));
  assert.ok(source.includes("console.debug('[web-vitals]', name, value)"));
  assert.doesNotMatch(source, /fetch\s*\(|sendBeacon|XMLHttpRequest|WebSocket|localStorage|sessionStorage|document\.|location\./);
});

test('Web pins the Vitest server peer to a reviewed development dependency', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(manifest.devDependencies.vite, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.dependencies.vite, undefined);
  const installed = JSON.parse(readFileSync(new URL('../node_modules/vite/package.json', import.meta.url), 'utf8'));
  assert.equal(installed.version, manifest.devDependencies.vite);
});
