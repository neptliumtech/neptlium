import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const page = readFileSync(new URL('../app/page.tsx', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const homepage = readFileSync(new URL('../app/home-elite.module.css', import.meta.url), 'utf8');

test('current homepage states a concise capital proposition and focused exploration paths', () => {
  assert.match(page, /Capital, intelligently managed\./);
  assert.match(page, /href="\/contact"[\s\S]*Contact us/);
  assert.match(page, /href="\/products"[\s\S]*Explore products/);
  assert.equal((page.match(/<h1/g) ?? []).length, 1);
});

test('homepage uses clearly illustrative product compositions without fabricated customer state', () => {
  assert.match(page, /<SovereignBackdrop/);
  assert.match(page, /DISCLOSURES\.investment/);
  const consoleSource = readFileSync(new URL('../components/home-product-console.tsx', import.meta.url), 'utf8');
  assert.match(consoleSource, /Illustrative interface/);
  assert.match(consoleSource, /Not customer data/);
  // The composition is an interactive, labelled tab set rather than a hidden decorative image.
  assert.match(consoleSource, /role="tablist"/);
  assert.match(consoleSource, /aria-selected=\{/);
  assert.match(consoleSource, /Unknown is never shown as zero/);
  assert.doesNotMatch(consoleSource, /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|balance:\s*[0-9]/i);
  if (/ProductStage|InvestCollections/.test(page)) {
    assert.match(page, /Conceptual industry imagery\.[\s\S]*No actual companies, customer holdings, returns or investment availability are[\s\S]*represented\./i);
  }
  assert.doesNotMatch(
    page,
    /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|guaranteed returns?|projected returns?|customer AUM/i,
  );
});

test('elite homepage styling is scoped and responsive after the established global system', () => {
  assert.match(layout, /neptlium-visual-direction\.css/);
  assert.match(page, /home-elite\.module\.css/);
  assert.match(homepage, /@media\s*\(max-width:\s*1080px\)/);
  assert.match(homepage, /@media\s*\(max-width:\s*760px\)/);
  assert.match(homepage, /@media\s*\(max-width:\s*390px\)/);
  assert.match(homepage, /prefers-reduced-motion:\s*reduce/);
});

test('homepage architecture introduces financial world, product families, movement, product character, coherence and intelligence', () => {
  for (const context of [
    'Different needs. One financial perspective',
    'Clarity before complexity',
    'Find the right direction for your finances',
  ]) {
    assert.match(page, new RegExp(context.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), 'i'));
  }
  assert.match(page, /<PlatformIndex/);
  assert.match(page, /<HomeProductConsole/);
  assert.doesNotMatch(page, /COMMERCIAL_SOLUTIONS\.map/);
  assert.match(page, /Trust and responsibility/);
  assert.doesNotMatch(
    page,
    /currently available public capability|not configured|capability unavailable/i,
  );
});
