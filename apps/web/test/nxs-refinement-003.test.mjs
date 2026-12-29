import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '../../..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');

test('all seven application surfaces consume the existing shared page heading', () => {
  for (const file of [
    'apps/web/components/page-header.tsx',
    'apps/app/app/dashboard/components.tsx',
    'apps/treasury/app/dashboard/[[...section]]/page.tsx',
    'apps/pay/app/page.tsx',
    'apps/admin/components/layout/PageHeader.tsx',
    'apps/docs/app/page.tsx',
    'apps/status/app/page.tsx',
  ]) {
    assert.match(read(file), /<ExperienceHeading\b/, file);
    assert.match(read(file), /from ['"]@neptlium\/ui['"]/, file);
  }
});

test('shared heading has semantic levels, label associations and responsive actions', () => {
  const component = read('packages/ui/src/components/ProductLayout.tsx');
  const css = read('packages/ui/src/styles/nts.css');
  assert.match(component, /level === 1 \? 'h1' : 'h2'/);
  assert.match(component, /<Heading id=\{titleId\}/);
  assert.match(component, /\{actions && <div className="nxs-heading-actions">/);
  assert.match(css, /\.nxs-heading-actions\s*\{[^}]*flex-wrap: wrap/);
  assert.match(css, /@media \(max-width: 40rem\)/);
  assert.match(css, /overflow-wrap: anywhere/);
});

test('public NXN lockups use existing canonical geometry and retain unavailable states', () => {
  const component = read('packages/ui/src/components/ProductLayout.tsx');
  assert.match(component, /<NeptliumMark size=\{24\} decorative/);
  assert.match(component, /<NeptliumWordmark width=\{100\}/);
  const pay = read('apps/pay/app/i/[publicToken]/page.tsx');
  assert.match(pay, /Payment execution unavailable/);
  assert.match(pay, /Invalid payment link/);
  assert.match(pay, /aria-label="Unavailable">—/);
  assert.doesNotMatch(pay, /<button|\$0\.00/);
  assert.match(read('apps/status/app/page.tsx'), /Status data unavailable/);
});

test('candidate deployment exclusions are exact-branch and retain existing settings', () => {
  for (const app of ['api', 'app', 'admin', 'treasury', 'pay', 'web']) {
    const config = JSON.parse(read(`apps/${app}/vercel.json`));
    assert.deepEqual(config.git.deploymentEnabled, { 'design/nxs-refinement-003': false });
  }
});
