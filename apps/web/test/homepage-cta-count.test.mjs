import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
const page = source.match(/<section\b[^>]*aria-labelledby="home-title"[\s\S]*?<\/section>/)?.[0] ?? '';

test('homepage hero keeps two focused brand and journey actions', () => {
  assert.equal((page.match(/About Neptlium/g) ?? []).length, 1);
  assert.equal((page.match(/Explore solutions/g) ?? []).length, 1);
  assert.match(page, /href="\/company"/);
  assert.match(page, /href="\/solutions"/);
  assert.doesNotMatch(page, /Explore the Platform|View Investment Solutions/);
});
