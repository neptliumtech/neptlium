import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { AUDIENCE_NAVIGATION, NAVIGATION, FOOTER_NAVIGATION } from '../lib/content/public-architecture.ts';
const read = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('desktop and mobile share distinct canonical audience entry points', () => {
  assert.deepEqual(AUDIENCE_NAVIGATION.map(x=>x.href), ['/personal','/business']);
  for (const link of AUDIENCE_NAVIGATION) {
    assert.ok(NAVIGATION.flatMap(x=>x.groups.flatMap(g=>g.links)).some(x=>x.href===link.href));
    assert.ok(FOOTER_NAVIGATION.flatMap(x=>x.links).some(x=>x.href===link.href));
  }
  for (const file of ['site-header','mobile-navigation']) assert.match(read('components/'+file+'.tsx'), /AUDIENCE_NAVIGATION/);
  assert.match(read('components/site-footer.tsx'), /FOOTER_NAVIGATION\.map/);
});
test('corporate compact styling preserves touch targets and the candidate mark palette', () => {
  const css = read('app/neptlium-visual-direction.css');
  assert.match(css, /mobile-section-label\s*\{ min-height: 44px/);
  assert.match(css, /data-sovereign-plane='obsidian'[^\n]+brand-mark-flow path:nth-child\(2\) \{ fill: #BFC5CB/);
});
