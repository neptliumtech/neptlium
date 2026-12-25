import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('homepage metadata explicitly includes the brand because the root template does not apply to its same-segment page', () => {
  const page = read('app/page.tsx');
  assert.match(page, /createPageMetadata\(\{[\s\S]*?title: 'Financial technology for a clearer way forward — Neptlium',[\s\S]*?path: '\/'/);
});

test('pricing metadata uses the shared page helper without changing the robots policy', () => {
  const page = read('app/pricing/page.tsx');
  assert.match(page, /\.\.\.createPageMetadata\(\{[\s\S]*?path: '\/pricing',[\s\S]*?index: false/);
  assert.match(page, /robots: \{ index: false, follow: true \}/);
});

test('legal document status and contents belong to the main reading landmark', () => {
  const view = read('components/legal-document.tsx');
  assert.match(view, /<div className=\{styles\.aside\}>[\s\S]*?<DocumentStatus doc=\{doc\} \/>[\s\S]*?<nav className=\{styles\.contents\} aria-label="On this page">/);
  assert.doesNotMatch(view, /<aside className=\{styles\.aside\}>/);
  assert.match(view, /role="note" aria-label="Draft notice"/);
});
