import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NXN_WORDMARK_PATH, NXN_WORDMARK_VIEWBOX } from '../../../packages/ui/src/shell/brandGeometry.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('weighted uppercase wordmark is eight solid letters with a P counter', () => {
  assert.equal(NXN_WORDMARK_VIEWBOX, '0 0 114 20');
  assert.equal((NXN_WORDMARK_PATH.match(/M/g) ?? []).length, 9);
  assert.equal((NXN_WORDMARK_PATH.match(/Z/g) ?? []).length, 9);
  assert.match(NXN_WORDMARK_PATH, /M79\.1 2\.3H81\.95V17\.7H79\.1Z/);
});

test('historical NXN runtime and distributed wordmarks retain identical filled contours', () => {
  assert.match(read('../../../packages/ui/src/shell/NeptliumMark.tsx'), /<path d=\{NXN_WORDMARK_PATH\} fill="currentColor" \/>/);
  for (const name of [
    'neptlium-wordmark.svg',
    'neptlium-lockup-horizontal-dark.svg', 'neptlium-lockup-horizontal-light.svg',
    'neptlium-lockup-stacked-dark.svg', 'neptlium-lockup-stacked-light.svg',
  ]) {
    const asset = read(`../../../packages/ui/assets/brand/${name}`);
    assert.ok(asset.includes(`d="${NXN_WORDMARK_PATH}" fill="`), name);
    assert.doesNotMatch(asset, /stroke-width=/);
  }
});

test('public social identity uses canonical Keystone filled contours', () => {
  const og = read('../app/opengraph-image.tsx');
  assert.match(og, /<path fillRule="evenodd" d=\{KEYSTONE_WORDMARK_PATH\} fill=\{KEYSTONE_COLORS\.white\} \/>/);
  assert.match(og, /viewBox=\{KEYSTONE_WORDMARK_VIEWBOX\}/);
  assert.match(og, /d=\{KEYSTONE_MARK_PATH\}/);
});
