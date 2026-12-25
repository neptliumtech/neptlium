import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ROUTE_POLICY } from '../lib/content/public-architecture.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const pageFor = (route) => `app${route}/page.tsx`;
const config = read('next.config.mjs');
const routesWith = (policy) =>
  Object.entries(ROUTE_POLICY)
    .filter(([, value]) => value === policy)
    .map(([route]) => route);

// Source lint only: the production-build marketing E2E suite checks rendered robots.
test('source declares noindex metadata for every supporting route', () => {
  for (const route of routesWith('public-supporting-noindex')) {
    const page = pageFor(route);
    assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), `${route} has no page`);
    const source = read(page);
    // Legal documents derive robots from draft status, which legal-pages.test.mjs enforces.
    assert.match(source, /index:\s*false|legalMetadata\(/, `${route} is policy noindex but indexable`);
  }
});

test('every legacy redirect route redirects permanently', () => {
  for (const route of routesWith('legacy-redirect')) {
    const configured = new RegExp(`source:\\s*'${route}',[^}]*permanent:\\s*true`).test(config);
    const page = pageFor(route);
    const inPage =
      existsSync(new URL(`../${page}`, import.meta.url)) && /permanentRedirect\(/.test(read(page));
    assert.ok(configured || inPage, `${route} is a legacy redirect without a permanent redirect`);
  }
});

test('every configured redirect source is classified as a redirect', () => {
  const redirects = config.slice(config.indexOf('redirects()'), config.indexOf('headers()'));
  for (const [, source] of redirects.matchAll(/source:\s*'([^']+)'/g)) {
    assert.ok(
      ['legacy-redirect', 'external-product'].includes(ROUTE_POLICY[source]),
      `${source} redirects but is classified ${ROUTE_POLICY[source] ?? 'unclassified'}`,
    );
  }
});
