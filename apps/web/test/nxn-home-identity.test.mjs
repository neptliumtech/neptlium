import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage uses a full-bleed static architectural artwork, not a repeated logo', () => {
  const art = read('components/sovereign-backdrop.tsx');
  const css = read('components/sovereign-backdrop.module.css');
  const contract = read('components/solution-art.tsx');
  assert.match(art, /<SolutionArt kind="home-architecture" home/);
  assert.match(contract, /data-nxn-backdrop=\{home/);
  assert.match(contract, /data-hero-artwork=\{home/);
  assert.match(contract, /aria-hidden="true"/);
  assert.doesNotMatch(art + contract, /NXN_MARK_PATH|NXN_OUTLINE|<svg|<picture|<Image|<img|animate|requestAnimationFrame|<video|<iframe/);
  assert.match(css, /\.field\s*\{[\s\S]*?inset: 0/);
  assert.match(css, /background-size: cover/);
  assert.match(css, /home-architecture-640\.webp/);
  assert.match(css, /home-architecture-1280\.webp/);
  assert.doesNotMatch(css, /animation:|transition:/);
});

test('public masthead, mobile navigation and footer share neutral emblem-led lockup', () => {
  const brand = read('components/brand.tsx');
  assert.match(brand, /<BrandMark[\s\S]*<NeptliumWordmark/);
  assert.match(brand, /aria-label="Neptlium home"/);
  for (const name of ['site-header', 'mobile-navigation', 'site-footer']) {
    assert.match(read(`components/${name}.tsx`), /<Brand(?: onClick=\{onClose\})? \/>/);
  }
});
