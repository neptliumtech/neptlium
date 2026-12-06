import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rails = fs.readFileSync('../../packages/ui/src/components/CapitalRails.tsx', 'utf8');
const tokens = fs.readFileSync('../../packages/ui/src/styles/tokens.css', 'utf8');
const design = fs.readFileSync('../../docs/experience/DESIGN_SYSTEM.md', 'utf8');
const home = fs.readFileSync('./app/page.tsx', 'utf8');

test('Capital Rails geometry derives from the canonical NXN emblem', () => {
  assert.match(rails, /NXN_RAIL_LINES/);
  assert.match(rails, /from ['"]..\/shell\/brandGeometry['"]/);
});

test('Capital Rails use canonical semantic tokens and reduced motion', () => {
  for (const token of ['--rail-shadow', '--rail-structural', '--rail-active', '--rail-evidence']) {
    assert.match(tokens, new RegExp(token));
  }
  assert.match(tokens, /prefers-reduced-motion: reduce/);
  assert.match(tokens, /\.n-capital-rails/);
});

test('institutional homepage uses commercial discovery rather than Capital Rails', () => {
  assert.match(home, /<SovereignBackdrop \/>/);
  assert.match(home, /<SolutionStories/);
  assert.doesNotMatch(home, /COMMERCIAL_SOLUTIONS\.map/);
  assert.doesNotMatch(home, /CapitalRails|SignatureHeroObject/);
});

test('design authority documents extension rules and financial authority boundaries', () => {
  assert.match(design, /Neptlium Capital Rails/);
  assert.match(design, /Provider confirmation never receives the Available treatment/);
  assert.match(design, /Future developers MUST extend CapitalRails/);
});
