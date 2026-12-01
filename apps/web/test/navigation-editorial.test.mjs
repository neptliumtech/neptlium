import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const architecture = readFileSync(new URL('../lib/content/public-architecture.ts', import.meta.url), 'utf8');

test('primary navigation uses canonical progressive product discovery', () => {
  const navBlock = architecture.slice(
    architecture.indexOf('export const NAVIGATION'),
    architecture.indexOf('export const INDEXABLE_ROUTES'),
  );
  for (const label of ['Solutions', 'Products', 'Platform', 'Resources', 'Company']) {
    assert.match(navBlock, new RegExp(`label: '${label}'`));
  }
  assert.ok(navBlock.indexOf("label: 'Solutions'") < navBlock.indexOf("label: 'Products'"));
  assert.doesNotMatch(navBlock, /label: 'Individuals'|label: 'Institutions'/);
});

test('product discovery exposes the six canonical capabilities', () => {
  const productBlock = architecture.slice(
    architecture.indexOf('export const PRODUCT_LINKS'),
    architecture.indexOf('export const NAVIGATION'),
  );
  for (const label of ['Capital', 'Portfolio', 'Investments', 'Treasury', 'Intelligence', 'Infrastructure']) {
    assert.match(productBlock, new RegExp(`label: '${label}'`));
  }
});


test('footer preserves native disclosure and canonical Docs destination', () => {
  const footer = readFileSync(new URL('../components/site-footer.tsx', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(footer, /<details key=\{group.label\}>\s*<summary>\{group.label\}<\/summary>/);
  assert.match(footer, /\['Docs', SITE.docsUrl\]/);
  assert.match(architecture, /label: 'Docs',\s*href: 'https:\/\/docs.neptlium.com'/);
  assert.match(css, /\.footer-mobile-directory summary::after\{[^}]*border-bottom:1px solid currentColor/);
  assert.match(css, /\.footer-mobile-directory details\[open\]>summary::after\{transform:rotate\(225deg\)\}/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.footer-mobile-directory summary::after\{transition:none\}\}/);
});
