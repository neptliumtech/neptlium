import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
const page = source.match(/<section\b[^>]*aria-labelledby="home-title"[\s\S]*?<\/section>/)?.[0] ?? '';

test('homepage hero keeps two focused account and product actions', () => {
  assert.equal((page.match(/<MarketingLink\b/g) ?? []).length, 2);
  assert.equal((page.match(/Get started/g) ?? []).length, 1);
  assert.equal((page.match(/Explore products/g) ?? []).length, 1);
  assert.match(page, /href=\{SITE\.personalSignUpUrl\}/);
  assert.match(page, /href="\/products"/);
  assert.doesNotMatch(page, /Explore the Platform|View Investment Solutions/);
});
