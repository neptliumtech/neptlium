import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const { assets } = JSON.parse(read('assets/sovereign-editorial/manifest.json'));

test('editorial masters and responsive derivatives are traceable and bounded', () => {
  assert.deepEqual(assets.map(a => a.id).sort(), ['ai-compute', 'capital', 'capital-allocation', 'capital-intelligence', 'capital-investments', 'capital-portfolio', 'cloud-software', 'company', 'digital-infrastructure', 'energy-power', 'global-innovation', 'home-architecture', 'institutional', 'treasury', 'treasury-operations', 'treasury-payments', 'treasury-visibility']);
  for (const asset of assets) {
    assert.equal(createHash('sha256').update(read(asset.master)).digest('hex'), asset.sha256);
    assert.match(asset.classification, /conceptual/);
    assert.deepEqual(asset.derivatives.map(d => d.width), [640, 1280]);
    for (const derivative of asset.derivatives) {
      const bytes = read(derivative.path);
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      assert.equal(bytes.length, derivative.bytes);
      assert.ok(bytes.length < 90_000, 'responsive derivative exceeds budget');
    }
  }
});

test('editorial artwork is responsive, explicitly conceptual and deferred below the fold', () => {
  const component = read('components/solution-art.tsx').toString();
  assert.match(component, /srcSet/);
  assert.match(component, /alt=""/);
  assert.match(component, /Conceptual artwork/);
  assert.match(component, /priority \? 'eager' : 'lazy'/);
  assert.match(read('components/marketing-icon.tsx').toString(), /aria-hidden="true" focusable="false"/);
});

test('each research collection has its own traceable industry image', async () => {
  const { COLLECTIONS } = await import('../lib/content/invest.ts');
  assert.equal(new Set(COLLECTIONS.map(item => item.image)).size, COLLECTIONS.length);
  for (const item of COLLECTIONS) {
    const asset = assets.find(asset => asset.id === item.slug);
    assert.ok(asset);
    assert.equal(item.image, '/' + asset.derivatives[1].path.replace('public/', ''));
  }
});
