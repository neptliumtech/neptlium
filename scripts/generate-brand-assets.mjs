import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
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
outputs.set(dir + 'neptlium-wordmark-white.svg', svg(NXN_WORDMARK_VIEWBOX, word(NXN_COLORS.white)));
for (const [theme, foreground, symbol] of [['light', NXN_COLORS.obsidian, NXN_COLORS.teal], ['dark', NXN_COLORS.white, NXN_COLORS.platinum], ['mono-dark', NXN_COLORS.obsidian, NXN_COLORS.obsidian], ['mono-light', NXN_COLORS.white, NXN_COLORS.white]]) {
  outputs.set(dir + `neptlium-lockup-horizontal-${theme}.svg`,
    svg('0 0 166 40', mark(symbol) + `<g transform="translate(49 10)">${word(foreground)}</g>`));
  outputs.set(dir + `neptlium-lockup-stacked-${theme}.svg`,
    svg('0 0 126 82', `<g transform="translate(43 4)">${mark(symbol)}</g><g transform="translate(6 55)">${word(foreground)}</g>`));
}
const icon = svg(NXN_VIEWBOX, `<rect width="40" height="40" rx="8" fill="${NXN_COLORS.obsidian}"/><g transform="translate(4 4) scale(.8)">${mark(NXN_COLORS.platinum)}</g>`);
outputs.set(dir + 'neptlium-app-icon.svg', icon);
outputs.set(dir + 'neptlium-app-icon-teal.svg', svg(NXN_VIEWBOX, `<rect width="40" height="40" rx="8" fill="${NXN_COLORS.teal}"/><g transform="translate(4 4) scale(.8)">${mark(NXN_COLORS.white)}</g>`));
for (const app of ['web', 'app', 'treasury', 'pay', 'admin', 'docs', 'status']) {
  outputs.set(`apps/${app}/public/icon.svg`, icon);
}
// Public distribution copies are derived, not independently drawn. Resolve the
// pinned Sharp version used by the Web workspace's Next image pipeline.
const requireFromWeb = createRequire(resolve(root, 'apps/web/package.json'));
const requireFromNext = createRequire(requireFromWeb.resolve('next/package.json'));
const sharp = requireFromNext('sharp');
const publicDir = 'apps/web/public/brand/';
const publicAssets = [];
for (const [path, content] of [...outputs]) {
  if (!path.startsWith(dir) || path.endsWith('-ion.svg')) continue;
  const name = path.slice(dir.length, -4);
  const svgName = name + '.svg';
  outputs.set(publicDir + svgName, content);
  const width = name.includes('lockup-horizontal') || name.includes('wordmark') ? 1600 : name.includes('lockup-stacked') ? 1024 : name.includes('app-icon') ? 1024 : 512;
  const png = await sharp(Buffer.from(content), { density: 288 }).resize({ width }).png().toBuffer();
  const metadata = await sharp(png).metadata();
  const pngName = name + '.png';
  outputs.set(publicDir + pngName, png);
  publicAssets.push({ id: name, svg: svgName, png: pngName, width: metadata.width, height: metadata.height, sha256: createHash('sha256').update(png).digest('hex') });
}
// Use the byte-verified 1024px primary icon as the source for tiny icons.
// Explicit alpha-weighted area sampling avoids platform-specific SVG/resizer
// rounding at 16px and 32px while preserving the original silhouette.
const master = await sharp(outputs.get(publicDir + 'neptlium-app-icon.png'))
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
async function smallIcon(size) {
  const width = master.info.width;
  if (width !== master.info.height || width % size !== 0 || master.info.channels !== 4)
    throw new Error('Unexpected canonical icon dimensions');
  const block = width / size;
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let alpha = 0, red = 0, green = 0, blue = 0;
    for (let dy = 0; dy < block; dy++) for (let dx = 0; dx < block; dx++) {
      const i = ((y * block + dy) * width + x * block + dx) * 4;
      const a = master.data[i + 3];
      alpha += a;
      red += master.data[i] * a;
      green += master.data[i + 1] * a;
      blue += master.data[i + 2] * a;
    }
    const i = (y * size + x) * 4;
    if (alpha) {
      pixels[i] = Math.round(red / alpha);
      pixels[i + 1] = Math.round(green / alpha);
      pixels[i + 2] = Math.round(blue / alpha);
    }
    pixels[i + 3] = Math.round(alpha / (block * block));
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 0, adaptiveFiltering: false }).toBuffer();
}
for (const size of [16, 32, 64, 128, 180, 192, 512]) {
  const png = size <= 32 ? await smallIcon(size) :
    await sharp(Buffer.from(icon), { density: 288 }).resize(size, size).png().toBuffer();
  outputs.set(publicDir + `neptlium-icon-${size}.png`, png);
}
outputs.set(publicDir + 'manifest.json', JSON.stringify({ identity: 'NXN Sovereign Titanium', release: '2026-12-21', source: 'packages/ui/src/shell/brandGeometry.ts', assets: publicAssets, iconSizes: [16,32,64,128,180,192,512] }, null, 2) + '\n');
let failures = 0;
for (const [relative, content] of outputs) {
  const path = resolve(root, relative);
  if (check) {
    let actual = '';
    try { actual = readFileSync(path); } catch { /* missing is drift */ }
    if (!Buffer.isBuffer(actual) || !actual.equals(Buffer.from(content))) { console.error('Brand asset drift: ' + relative); failures++; }
  } else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
}
if (failures) process.exitCode = 1;
else console.log(`${check ? 'Verified' : 'Generated'} ${outputs.size} NXN vector and distribution assets.`);
