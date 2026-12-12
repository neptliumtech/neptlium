import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { NXN_MARK_PATH, NXN_WORDMARK_PATH } from '../../../packages/ui/src/shell/brandGeometry.ts';
import { publishedProfiles } from '../lib/content/leadership.ts';
import { NAVIGATION, FOOTER_NAVIGATION, ROUTE_POLICY } from '../lib/content/public-architecture.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url));
const manifest = JSON.parse(read('public/brand/manifest.json'));

test('every published vector is source-derived and each PNG has the recorded dimensions and digest', () => {
  assert.equal(manifest.assets.length, 16);
  for (const asset of manifest.assets) {
    const svg = read('public/brand/' + asset.svg).toString();
    assert.equal(svg, read('../../packages/ui/assets/brand/' + asset.svg).toString());
    assert.ok(svg.includes(NXN_MARK_PATH) || svg.includes(NXN_WORDMARK_PATH));
    const png = read('public/brand/' + asset.png);
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), asset.width);
    assert.equal(png.readUInt32BE(20), asset.height);
    assert.equal(createHash('sha256').update(png).digest('hex'), asset.sha256);
  }
  for (const size of manifest.iconSizes) {
    const png = read(`public/brand/neptlium-icon-${size}.png`);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test('distribution assets verify against the canonical generator', () => {
  const script = fileURLToPath(new URL('../../../scripts/generate-brand-assets.mjs', import.meta.url));
  assert.match(execFileSync(process.execPath, [script, '--check'], { encoding: 'utf8' }), /Verified 64 NXN/);
});

test('official assets are reachable via company and footer without adding a top-level product', () => {
  assert.equal(ROUTE_POLICY['/company/brand'], 'public-supporting-noindex');
  assert.ok(NAVIGATION.find(section => section.label === 'Company').groups.some(group => group.links.some(link => link.href === '/company/brand')));
  assert.ok(FOOTER_NAVIGATION.find(group => group.label === 'Company').links.some(link => link.href === '/company/brand'));
  assert.match(read('app/press/page.tsx').toString(), /\/company\/brand/);
  assert.match(read('app/company/page.tsx').toString(), /\/company\/brand/);
  assert.match(read('app/company/leadership/page.tsx').toString(), /not a list of confirmed appointments/);
  assert.ok(publishedProfiles.every(profile => profile.name && profile.biography.length));
});
