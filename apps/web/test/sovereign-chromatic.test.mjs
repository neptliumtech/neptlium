import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('public Web opts into the shared Sovereign palette alongside Wealth without changing editorial planes', () => {
  const tokens = read('../../packages/ui/src/styles/tokens.css');
  assert.match(read('app/layout.tsx'), /data-neptlium-surface="web"/);
  for (const [role, value] of [['obsidian','#18191c'],['titanium','#c4c8ce'],['champagne','#d8bfa0'],['graphite','#34363b'],['porcelain','#f4f1eb'],['paper','#ffffff']]) {
    assert.ok(tokens.includes(`--nxn-${role}: ${value}`));
  }
  assert.match(tokens, /html\[data-neptlium-surface='web'\] \[data-sovereign-plane='capital'\]/);
  for (const [route, plane] of [['capital','capital'],['treasury','platinum'],['institutional','institutional']]) {
    assert.ok(read(`app/${route}/page.tsx`).includes(`plane="${plane}"`));
  }
  assert.match(read('app/page.tsx'), /data-sovereign-plane="obsidian"/);
  assert.match(read('components/site-footer.tsx'), /data-sovereign-plane="obsidian"/);
  assert.match(read('components/legal-document.tsx'), /data-sovereign-plane="paper"/);
});

test('live identity surfaces carry no retired ivory/carbon palette values', () => {
  const og = read('app/opengraph-image.tsx');
  assert.doesNotMatch(og, /#[0-9a-f]{3,8}\b|rgba?\(/i, 'Open Graph art composes NXN_COLORS only');
  assert.match(og, /color: NXN_COLORS\.platinum/);
  for (const route of ['infrastructure', 'products']) {
    assert.doesNotMatch(read(`app/${route}/page.tsx`), /data-npt-surface="ivory"/, route);
  }
  const globals = read('app/globals.css');
  for (const surface of ['editorial', 'emphasis']) {
    const rule = globals.match(new RegExp(`\\[data-web-surface='${surface}'\\] \\{[^}]*\\}`))?.[0] ?? '';
    assert.match(rule, /color: var\(--/, surface);
    assert.doesNotMatch(rule, /#[0-9a-f]{3,8}\b/i, surface);
  }
  assert.doesNotMatch(globals, /--web-surface-editorial:[^;]*#[0-9a-f]{3,8}/i);
});

test('real locally served Geist variable font assets and license exist', () => {
  for (const name of ['geist-latin','geist-latin-ext','geist-mono-latin','geist-mono-latin-ext']) {
    const file = new URL(`../public/fonts/${name}.woff2`, import.meta.url);
    assert.ok(statSync(file).size > 10000);
    assert.equal(readFileSync(file).subarray(0, 4).toString(), 'wOF2');
    assert.ok(read('../../packages/ui/src/styles/fonts.css').includes(`/fonts/${name}.woff2`));
    assert.deepEqual(readFileSync(file), readFileSync(new URL(`../../app/public/fonts/${name}.woff2`, import.meta.url)));
  }
  assert.match(read('public/fonts/OFL.txt'), /SIL OPEN FONT LICENSE Version 1.1/);
  assert.equal(read('public/fonts/OFL.txt'), read('../app/public/fonts/OFL.txt'));
  assert.match(read('app/globals.css'), /@neptlium\/ui\/styles\/fonts\.css/);
});
