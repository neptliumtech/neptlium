import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('public Web opts into the shared Sovereign palette without changing authenticated surfaces', () => {
  const tokens = read('../../packages/ui/src/styles/tokens.css');
  assert.match(read('app/layout.tsx'), /data-neptlium-surface="web"/);
  for (const [role, value] of [['obsidian','#101214'],['platinum','#bfc5cb'],['deep-teal','#005c57'],['paper','#ffffff']]) {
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

test('real locally served Geist variable font assets and license exist', () => {
  for (const name of ['geist-latin','geist-latin-ext','geist-mono-latin','geist-mono-latin-ext']) {
    const file = new URL(`../public/fonts/${name}.woff2`, import.meta.url);
    assert.ok(statSync(file).size > 10000);
    assert.equal(readFileSync(file).subarray(0, 4).toString(), 'wOF2');
    assert.ok(read('app/globals.css').includes(`/fonts/${name}.woff2`));
  }
  assert.match(read('public/fonts/OFL.txt'), /SIL OPEN FONT LICENSE Version 1.1/);
});
