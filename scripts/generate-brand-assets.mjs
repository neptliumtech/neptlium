import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import {
  NXN_MARK_PATH, NXN_OUTLINE, NXN_VIEWBOX, NXN_COLORS, NXN_WORDMARK_PATH,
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
// Tiny icons are rendered directly from the canonical vector geometry with
// fixed supersampling and an uncompressed PNG stream. No platform rasterizer,
// libpng filtering or compression heuristics enter the byte-level contract.
function pngChunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  let crc = 0xffffffff;
  for (const byte of Buffer.concat([name, data])) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const trailer = Buffer.alloc(4);
  trailer.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, name, data, trailer]);
}
function smallIcon(size) {
  const samples = 16;
  const raw = Buffer.alloc(size * (1 + size * 4));
  const rgb = hex => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16));
  const background = rgb(NXN_COLORS.obsidian);
  const foreground = rgb(NXN_COLORS.platinum);
  function insideMark(x, y) {
    x = (x - 4) / .8;
    y = (y - 4) / .8;
    let inside = false;
    for (let i = 0, j = NXN_OUTLINE.length - 1; i < NXN_OUTLINE.length; j = i++) {
      const [xi, yi] = NXN_OUTLINE[i], [xj, yj] = NXN_OUTLINE[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let covered = 0, marked = 0;
    for (let sy = 0; sy < samples; sy++) for (let sx = 0; sx < samples; sx++) {
      const px = (x + (sx + .5) / samples) * 40 / size;
      const py = (y + (sy + .5) / samples) * 40 / size;
      const dx = px - Math.max(8, Math.min(32, px));
      const dy = py - Math.max(8, Math.min(32, py));
      if (dx * dx + dy * dy > 64) continue;
      covered++;
      if (insideMark(px, py)) marked++;
    }
    const i = y * (1 + size * 4) + 1 + x * 4;
    if (covered) for (let c = 0; c < 3; c++)
      raw[i + c] = Math.round((foreground[c] * marked + background[c] * (covered - marked)) / covered);
    raw[i + 3] = Math.round(255 * covered / (samples * samples));
  }
  // zlib header + a single final stored DEFLATE block + Adler-32.
  const block = Buffer.alloc(5);
  block[0] = 1;
  block.writeUInt16LE(raw.length, 1);
  block.writeUInt16LE(0xffff ^ raw.length, 3);
  let a = 1, b = 0;
  for (const byte of raw) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((b << 16) | a) >>> 0);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; header[9] = 6;
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    pngChunk('IHDR', header),
    pngChunk('IDAT', Buffer.concat([Buffer.from([0x78, 0x01]), block, raw, adler])),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
for (const size of [16, 32, 64, 128, 180, 192, 512]) {
  const png = size <= 32 ? smallIcon(size) :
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
