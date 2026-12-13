import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const css = readFileSync(join(root, 'app/global.css'), 'utf8');
const capitalPosition = readFileSync(join(root, 'components/product/CapitalPosition.tsx'), 'utf8');
const dashboard = readFileSync(join(root, 'app/dashboard/page.tsx'), 'utf8');
const bootstrap = readFileSync(join(root, 'lib/product/bootstrap.ts'), 'utf8');
const experience = readFileSync(join(root, 'components/product/OperatingExperience.tsx'), 'utf8');

test('authenticated product consumes shared brand semantics with restrained institutional authority', () => {
  assert.match(css, /@neptlium\/ui\/styles\/brand\.css/);
  assert.match(css, /@neptlium\/ui\/styles\/tokens\.css/);
  assert.match(css, /var\(--color-brand\)/);
  assert.doesNotMatch(css, /--color-canvas:\s*#[0-9a-f]/i);
  assert.doesNotMatch(css, /--color-sidebar:\s*#[0-9a-f]/i);
  assert.doesNotMatch(css, /#258BE5|#319EED/i);
  assert.doesNotMatch(css, /radial-gradient|linear-gradient/i);
});

test('authenticated product remains operationally quiet and numerically precise', () => {
  assert.match(css, /font-family:\s*var\(--font-sans\)/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /background-image:\s*none\s*!important/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('App and shared UI semantic surface, status and focus utilities reference declared tokens', () => {
  const shared = join(root, '../../packages/ui/src');
  const tokens = readFileSync(join(shared, 'styles/tokens.css'), 'utf8');
  const declaredColors = new Set(
    Array.from(tokens.matchAll(/--color-([a-z0-9-]+)\s*:/g), ([, role]) => role),
  );
  const scopes = [join(root, 'app'), join(root, 'components'), join(root, 'modules'), shared];
  const undefinedRoles = [];
  for (const scope of scopes) {
    for (const file of readdirSync(scope, { recursive: true }).filter((name) => name.endsWith('.tsx'))) {
      const source = readFileSync(join(scope, file), 'utf8');
      const classes = /\b(?:bg|text|border|ring|outline)-(surface-\d+|status-[a-z-]+|(?:border-)?focus(?:-ring)?)\b/g;
      for (const [utility, role] of source.matchAll(classes)) {
        if (!declaredColors.has(role)) undefinedRoles.push(`${file}: ${utility}`);
      }
    }
  }
  assert.deepEqual([...new Set(undefinedRoles)].sort(), []);
});

test('overview capital empty state stays truthful without repeated fabricated values', () => {
  assert.match(capitalPosition, /Capital not established yet\./);
  assert.match(
    capitalPosition,
    /Balances appear only after governed capital is available and reconciled\./,
  );
  assert.match(capitalPosition, /Provider observations are never presented as canonical balance\./);
  assert.match(capitalPosition, /View Capital Account/);
  assert.match(capitalPosition, /current governed capability response/);
  assert.doesNotMatch(capitalPosition, /unsupported|coming soon/i);
  assert.match(capitalPosition, /!empty \?/);
  assert.doesNotMatch(capitalPosition, /\$0(?:\.00)?/);
});

test('overview derives governed capital state from the shared bootstrap without fabricated valuation', () => {
  assert.match(dashboard, /OverviewExperience/);
  assert.match(bootstrap, /getOverviewState\(\)/);
  assert.match(bootstrap, /getCanonicalBalances\(\)/);
  assert.match(bootstrap, /getFundingCapabilities\(\)/);
  assert.match(bootstrap, /getTransferCapabilities\(\)/);
  assert.match(experience, /capitalBalanceView\(snapshot\.balanceSummary\)/);
  assert.match(experience, /CapitalHeadline/);
  assert.match(experience, /view\.kind === 'ZERO'/);
  assert.match(experience, /Your capital/);
  assert.match(experience, /Shown separately because no verified combined valuation is available/);
  assert.match(experience, /PrimaryActions/);
  assert.match(experience, /item\.state === 'ENABLED'/);
  assert.doesNotMatch(experience, /balance\?\.total_atomic\s*\?\?\s*['\"]0['\"]/);
});
