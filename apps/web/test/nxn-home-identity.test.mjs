import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage uses a full-bleed motion-safe architectural artwork, not a repeated logo', () => {
  const art = read('components/sovereign-backdrop.tsx');
  const css = read('components/sovereign-backdrop.module.css');
  assert.match(art, /data-nxn-backdrop data-hero-artwork/);
  assert.match(art, /home-architecture/);
  assert.match(art, /<picture/);
  assert.match(art, /alt="" fill/);
  assert.match(art, /fetchPriority="high"/);
  assert.ok(art.includes('href="/marketing/sovereign/digital-infrastructure-1280.webp" media="(width > 760px)"'));
  assert.ok(css.includes('digital-infrastructure-1280.webp'));
  assert.match(art, /aria-hidden="true"/);
  assert.doesNotMatch(art, /NXN_MARK_PATH|NXN_OUTLINE|<svg|animate|requestAnimationFrame|<video|<iframe/);
  assert.match(css, /\.art\s*\{[\s\S]*?inset: 0/);
  assert.match(css, /object-fit: cover/);
  assert.match(css, /prefers-reduced-motion:no-preference/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /animation:none/);
  assert.doesNotMatch(css, /infinite/);
  assert.match(css, /sovereign-depth 4\.8s ease-out both/);
});

test('public masthead, mobile navigation and footer share neutral emblem-led lockup', () => {
  const brand = read('components/brand.tsx');
  assert.match(brand, /<BrandMark[\s\S]*<NeptliumWordmark/);
  assert.match(brand, /aria-label="Neptlium home"/);
  for (const name of ['site-header', 'mobile-navigation', 'site-footer']) {
    assert.match(read(`components/${name}.tsx`), /<Brand(?: onClick=\{onClose\})? \/>/);
  }
});
