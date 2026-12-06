import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NXN_MARK_PATH, NXN_VIEWBOX, NXN_COLORS, NXN_WORDMARK_PATH,
  NXN_WORDMARK_VIEWBOX,
} from '../packages/ui/src/shell/brandGeometry.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const mark = (color) => `<path fill="${color}" d="${NXN_MARK_PATH}"/>`;
const word = (color) => `<path d="${NXN_WORDMARK_PATH}" fill="${color}"/>`;
const svg = (viewBox, content) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Neptlium">${content}</svg>\n`;
const outputs = new Map();
const dir = 'packages/ui/assets/brand/';
for (const [tone, color] of Object.entries(NXN_COLORS)) {
  outputs.set(dir + `neptlium-mark-${tone}.svg`, svg(NXN_VIEWBOX, mark(color)));
}
outputs.set(dir + 'neptlium-wordmark.svg', svg(NXN_WORDMARK_VIEWBOX, word(NXN_COLORS.obsidian)));
for (const [theme, foreground, symbol] of [['light', NXN_COLORS.obsidian, NXN_COLORS.teal], ['dark', NXN_COLORS.white, NXN_COLORS.platinum]]) {
  outputs.set(dir + `neptlium-lockup-horizontal-${theme}.svg`,
    svg('0 0 166 40', mark(symbol) + `<g transform="translate(49 10)">${word(foreground)}</g>`));
  outputs.set(dir + `neptlium-lockup-stacked-${theme}.svg`,
    svg('0 0 126 82', `<g transform="translate(43 4)">${mark(symbol)}</g><g transform="translate(6 55)">${word(foreground)}</g>`));
}
const icon = svg(NXN_VIEWBOX, `<rect width="40" height="40" rx="8" fill="${NXN_COLORS.obsidian}"/><g transform="translate(4 4) scale(.8)">${mark(NXN_COLORS.platinum)}</g>`);
outputs.set(dir + 'neptlium-app-icon.svg', icon);
for (const app of ['web', 'app', 'treasury', 'pay', 'admin', 'docs', 'status']) {
  outputs.set(`apps/${app}/public/icon.svg`, icon);
}
let failures = 0;
for (const [relative, content] of outputs) {
  const path = resolve(root, relative);
  if (check) {
    let actual = '';
    try { actual = readFileSync(path, 'utf8'); } catch { /* missing is drift */ }
    if (actual !== content) { console.error('Brand asset drift: ' + relative); failures++; }
  } else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
}
if (failures) process.exitCode = 1;
else console.log(`${check ? 'Verified' : 'Generated'} ${outputs.size} NXN SVG assets.`);
