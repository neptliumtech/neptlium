import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(appRoot, path), 'utf8');

function sourceFiles(dir) {
  return readdirSync(join(appRoot, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(appRoot, path)).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

test('customer surfaces present Neptlium Wealth as the product name', () => {
  assert.match(read('app/layout.tsx'), /title: 'Neptlium Wealth'/);
  const wizard = read('app/onboarding/OnboardingWizard.tsx');
  assert.match(wizard, /Set up Neptlium Wealth/);
  assert.match(wizard, /Enter Neptlium Wealth/);
  assert.match(read('components/navigation/dashboardNav.tsx'), /group: 'Wealth'/);
  assert.match(read('components/product/AccountSetupPrompt.tsx'), /Complete your Wealth profile/);
  assert.match(read('app/onboarding/page.tsx'), /check your Wealth profile/);

  const stale = ['app', 'components', 'lib', 'modules']
    .flatMap(sourceFiles)
    .filter((path) => /Neptlium Capital|Capital profile/.test(read(path)))
    .map((path) => relative(appRoot, join(appRoot, path)));
  assert.deepEqual(stale, []);
});

test('Wealth rename keeps Capital domain identifiers and routes', () => {
  const nav = read('components/navigation/dashboardNav.tsx');
  assert.match(nav, /label: 'Capital',[\s\S]*?href: '\/dashboard\/capital'/);
  assert.match(read('components/product/CapitalPosition.tsx'), /View Capital Account/);
  const family = readFileSync(join(appRoot, '../../packages/types/src/product-family.ts'), 'utf8');
  assert.match(family, /capital: \{\s*name: 'Neptlium Wealth'/);
  assert.match(family, /capital: 'app\.neptlium\.com'/);
});
