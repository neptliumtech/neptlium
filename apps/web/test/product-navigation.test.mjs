import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PRODUCTS, PRIMARY_PRODUCTS, CAPITAL_LINKS, TREASURY_LINKS, INSTITUTIONAL_LINKS, INFRASTRUCTURE_LINKS } from '../lib/content/public-architecture.ts';

const architecture = readFileSync(new URL('../lib/content/public-architecture.ts', import.meta.url), 'utf8');

test('public products expose only the two customer journeys, keeping capabilities distinct', () => {
  assert.deepEqual(PRODUCTS.map(({href}) => href), ['/capital', '/treasury']);
  assert.deepEqual(PRIMARY_PRODUCTS, PRODUCTS);
  assert.deepEqual(CAPITAL_LINKS.map(({href}) => href), ['/capital', '/investments', '/portfolio', '/allocation', '/intelligence']);
  assert.ok(TREASURY_LINKS.some(({href}) => href === '/payments'));
  assert.ok(INSTITUTIONAL_LINKS.some(({href}) => href === '/institutional'));
  assert.ok(INFRASTRUCTURE_LINKS.some(({href}) => href === '/infrastructure'));
});

test('legacy performance and capital-universe routes remain supporting rather than primary products', () => {
  assert.match(architecture, /'\/products\/performance': 'public-supporting-noindex'/);
  assert.match(architecture, /'\/products\/capital-universe': 'public-supporting-noindex'/);
});
