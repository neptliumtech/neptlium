import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('hero relief derives its front and depth facets from the same approved emblem', () => {
  const art = read('components/sovereign-backdrop.tsx');
  assert.match(art, /NXN_MARK_PATH, NXN_OUTLINE.*@neptlium\/ui/);
  assert.match(art, /NXN_OUTLINE\.flatMap/);
  assert.match(art, /<path d=\{NXN_MARK_PATH\} fill=/);
  assert.match(art, /aria-hidden="true"/);
  assert.doesNotMatch(art, /animate|requestAnimationFrame|<video|<iframe/);
  assert.doesNotMatch(read('components/sovereign-backdrop.module.css'), /animation:|transition:/);
});

test('public masthead, mobile navigation and footer share neutral emblem-led lockup', () => {
  const brand = read('components/brand.tsx');
  assert.match(brand, /<BrandMark[\s\S]*<NeptliumWordmark/);
  assert.match(brand, /aria-label="Neptlium home"/);
  for (const name of ['site-header', 'mobile-navigation', 'site-footer']) {
    assert.match(read(`components/${name}.tsx`), /<Brand(?: onClick=\{onClose\})? \/>/);
  }
});
