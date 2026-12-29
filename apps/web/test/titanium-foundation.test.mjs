import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { projectRuntimeTokens } from '../../../scripts/sync-nxs-runtime-tokens.mjs';

const read = (path) => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const tokens = read('packages/ui/src/styles/tokens.css');
const runtime = read('packages/ui/src/styles/tokens.runtime.css');
const hex = (role) => {
  const match = tokens.match(new RegExp('--' + role + ': (#[0-9a-f]{6});'));
  assert.ok(match, role);
  return match[1];
};
function luminance(value) {
  const channels = value.slice(1).match(/../g).map((c) => parseInt(c, 16) / 255);
  return channels.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) {
  const l = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l[0] + 0.05) / (l[1] + 0.05);
}
test('Titanium palette declares six approved colors, not a separate application-local identity', () => {
  for (const [role, expected] of Object.entries({
    'nxn-obsidian': '#18191c', 'nxn-graphite': '#34363b', 'nxn-titanium': '#c4c8ce',
    'nxn-champagne': '#d8bfa0', 'nxn-porcelain': '#f4f1eb', 'nxn-paper': '#ffffff',
  })) assert.equal(hex(role), expected);
  assert.doesNotMatch(tokens, /#005c57|#006e65|#70c9b9|#8bd9ca/i);
});
test('approved principal contrast pairs meet 4.5:1 for normal text', () => {
  for (const [a, b] of [
    ['nxn-porcelain', 'nxn-obsidian'],
    ['nxn-titanium', 'nxn-graphite'],
    ['nxn-champagne', 'nxn-obsidian'],
    ['nxn-paper', 'nxn-accent-on-light'],
    ['nxn-accent-on-light', 'nxn-porcelain'],
  ]) assert.ok(contrast(hex(a), hex(b)) >= 4.5, a + ' / ' + b);
});
test('plain-CSS surfaces consume a complete deterministic projection', () => {
  assert.equal(runtime, projectRuntimeTokens(tokens));
  assert.doesNotMatch(runtime, /^@theme/m);
  for (const app of ['treasury', 'pay', 'docs', 'status']) {
    const css = read('apps/' + app + '/app/global.css');
    assert.match(css, /@neptlium\/ui\/styles\/tokens\.runtime\.css/);
    assert.doesNotMatch(css, /#35d5c1/i);
  }
});
test('financial lifecycle semantics and reduced motion remain explicit', () => {
  for (const role of ['pending', 'processing', 'complete', 'failed', 'restricted', 'reconciling'])
    assert.match(tokens, new RegExp('--color-status-' + role + ':'));
  assert.match(tokens, /prefers-reduced-motion: reduce/);
  assert.match(tokens, /--motion-duration-fast: 1ms/);
});
