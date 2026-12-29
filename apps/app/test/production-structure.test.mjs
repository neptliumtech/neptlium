import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(join(appRoot, path), 'utf8');

test('authenticated application enforces neutral operating authority', () => {
  const global = read('app/global.css');
  const icon = read('public/icon.svg');
  const uiPackage = read('../../packages/ui/package.json');
  assert.match(global, /@import '@neptlium\/ui\/styles\/brand\.css'/);
  assert.match(global, /@import '@neptlium\/ui\/styles\/tokens\.css'/);
  assert.doesNotMatch(global, /--color-canvas:\s*#[0-9a-f]/i);
  assert.doesNotMatch(global, /--color-sidebar:\s*#[0-9a-f]/i);
  assert.doesNotMatch(global, /#258BE5|#319EED/);
  assert.match(uiPackage, /"\.\/styles\/brand\.css"/);
  assert.match(icon, /#101214/);
  assert.match(icon, /#BFC5CB/);
  assert.equal(icon, read('../../packages/ui/assets/brand/neptlium-app-icon.svg'));
  assert.doesNotMatch(global, /gradient|radial|crystalline|glow/i);
});

test('desktop authenticated navigation reflects the personal Capital hierarchy', () => {
  const nav = read('components/navigation/dashboardNav.tsx');
  const expected = [
    ['Overview', '/dashboard', 'Capital'],
    ['Portfolio', '/dashboard/portfolio', 'Capital'],
    ['Invest', '/dashboard/invest', 'Capital'],
    ['Capital', '/dashboard/capital', 'Capital'],
    ['Activity', '/dashboard/activity', 'Capital'],
  ];
  for (const [label, href, group] of expected) {
    assert.match(
      nav,
      new RegExp(`label: '${label}'[\\s\\S]*?href: '${href}'[\\s\\S]*?group: '${group}'`),
    );
  }
  assert.match(
    nav,
    /label: 'Help & Support'[\s\S]*?href: '\/dashboard\/support'[\s\S]*?group: 'Account'/,
  );
  assert.match(
    nav,
    /label: 'Settings'[\s\S]*?href: '\/dashboard\/settings'[\s\S]*?group: 'Account'/,
  );
  assert.doesNotMatch(nav, /label: 'Treasury'/);
  assert.doesNotMatch(nav, /href: '\/dashboard\/treasury'/);
});

test('mobile navigation is Overview Portfolio Invest Capital Activity', () => {
  const nav = read('components/navigation/dashboardNav.tsx');
  const primary = nav.slice(nav.indexOf('dashboardMobilePrimaryNavItems'));
  assert.deepEqual(
    [...primary.matchAll(/label: '([^']+)',\s*href: '([^']+)'/g)].map(([, label, href]) => [label, href]),
    [
      ['Overview', '/dashboard'],
      ['Portfolio', '/dashboard/portfolio'],
      ['Invest', '/dashboard/invest'],
      ['Capital', '/dashboard/capital'],
      ['Activity', '/dashboard/activity'],
    ],
  );
  assert.doesNotMatch(nav, /label: 'More'/);
  assert.doesNotMatch(nav, /href: '\/dashboard\/treasury'/);
});

test('destinations outside the mobile bar stay discoverable in context', () => {
  const experience = read('components/product/OperatingExperience.tsx');
  const section = (name) => {
    const start = experience.indexOf(`export function ${name}(`);
    return experience.slice(start, experience.indexOf('\nexport function ', start + 1));
  };
  assert.match(section('OverviewExperience'), /href="\/dashboard\/notifications"/);
  assert.match(section('PortfolioExperience'), /href="\/dashboard\/documents"/);
  assert.match(section('PortfolioExperience'), /href="\/dashboard\/allocation"/);
  assert.match(section('InvestExperience'), /href="\/dashboard\/companies"/);
  assert.match(read('components/navigation/ProfileMenu.tsx'), /href="\/dashboard\/settings"/);
  assert.doesNotMatch(experience, /href=['"]\/dashboard\/treasury['"]/);
});

test('authenticated shell preserves keyboard access, stable shared bootstrap and responsive containment', () => {
  const layout = read('app/dashboard/layout.tsx');
  const provider = read('components/product/ProductBootstrapProvider.tsx');
  const shell = read('../../packages/ui/src/shell/AppShell.tsx');
  const global = read('app/global.css');

  assert.match(layout, /ProductBootstrapProvider/);
  assert.match(layout, /brandDescriptor="Personal investing"/);
  assert.match(layout, /brandTone="teal"/);
  assert.match(layout, /Skip to application workspace/);
  assert.match(layout, /id="app-workspace"/);
  assert.match(layout, /tabIndex=\{-1\}/);
  assert.match(provider, /window\.setInterval\(refresh, 60_000\)/);
  assert.match(provider, /window\.addEventListener\('focus', refresh\)/);
  assert.match(provider, /document\.visibilityState === 'visible'/);
  assert.match(shell, /overflow-x-hidden/);
  assert.match(shell, /max-w-\[1400px\]/);
  assert.match(global, /\.app-skip-link:focus-visible/);
});

test('product-wide state vocabulary remains explicit and non-color-only', () => {
  const productState = read('components/product/ProductState.tsx');
  for (const state of [
    'LOADING',
    'AVAILABLE',
    'READY',
    'PENDING',
    'AWAITING_PROVISIONING',
    'CAPABILITY_DISABLED',
    'RESERVED',
    'RESTRICTED',
    'REQUIRES_APPROVAL',
    'NOT_CONFIGURED',
    'INELIGIBLE',
    'UNAVAILABLE',
    'NO_ACTIVITY',
    'NO_POSITION',
    'ERROR',
  ])
    assert.match(productState, new RegExp(`'${state}'`));
  assert.match(productState, /role=\{state === 'ERROR' \? 'alert'/);
  assert.match(productState, /state === 'LOADING' \? 'status'/);
});

test('Overview is a shared-bootstrap capital home without fabricated valuation', () => {
  const page = read('app/dashboard/page.tsx');
  const bootstrap = read('lib/product/bootstrap.ts');
  const experience = read('components/product/OperatingExperience.tsx');

  assert.match(page, /OverviewExperience/);
  for (const source of [
    'getOverviewState()',
    'getCanonicalBalances()',
    'getFundingCapabilities()',
    'getTransferCapabilities()',
    'getFundingActivity()',
    'getTransferActivity()',
  ]) {
    assert.equal(bootstrap.includes(source), true, `missing shared bootstrap source ${source}`);
  }
  assert.match(experience, /Your capital/);
  assert.match(experience, /Shown separately because no verified combined valuation is available/);
  assert.match(experience, /No performance history yet/);
  assert.doesNotMatch(experience, /balance\?\.total_atomic\s*\?\?\s*['\"]0['\"]/);
  assert.doesNotMatch(page, /getCanonicalBalances|getFundingCapabilities|getTransferCapabilities/);
});

test('Capital financial actions remain capability-driven and failure-aware', () => {
  const experience = read('components/product/OperatingExperience.tsx');
  assert.match(experience, /item\.state === 'ENABLED'/);
  assert.match(experience, /Funding methods unavailable/);
  assert.match(experience, /Transfer and withdrawal are not currently available/);
  assert.match(experience, /No funding methods available/);
  assert.doesNotMatch(experience, /Request movement/);
});

test('Portfolio remains evidence-aware and contains no execution authority', () => {
  const page = read('app/dashboard/portfolio/page.tsx');
  const experience = read('components/product/OperatingExperience.tsx');
  assert.match(page, /PortfolioExperience/);
  assert.match(experience, /Your portfolio value is not available to display right now/);
  assert.match(experience, /<PerformanceHistory state={performanceState}/);
  assert.match(experience, /Your investments could not be loaded/);
  assert.match(experience, /Your portfolio breakdown will appear when your investments have verified values/);
  assert.doesNotMatch(experience, />Buy<|>Sell<|>Trade<|Execute allocation/);
});

test('Allocation keeps internal readiness and progression out of ordinary investor presentation', () => {
  const experience = read('components/product/OperatingExperience.tsx');
  const start = experience.indexOf('export function AllocationExperience()');
  const end = experience.indexOf('export function ActivityExperience()', start);
  const allocation = experience.slice(start, end);
  assert.match(allocation, /Allocation information is not currently available for this account/);
  assert.match(allocation, /Observed allocation unavailable/);
  assert.doesNotMatch(allocation, /Not configured|Governed progression/);
});

test('legacy detailed capital workspace remains governed and provider-neutral', () => {
  const view = read('app/dashboard/capital-account/CapitalAccountView.tsx');
  const actions = read('app/dashboard/capital-account/actions.ts');
  assert.match(view, /productStateFromCapability/);
  assert.match(view, /A request does not confirm approval or settlement/);
  assert.match(view, /disabled=\{!canReviewMovement \|\| movementPending \|\| movementRecorded\}/);
  assert.match(view, /selectedTransfer\?\.state === 'ENABLED'/);
  assert.match(actions, /checkFundingOperationScope\(scope\) !== 'MATCH'/);
  assert.match(actions, /route\.state === 'ENABLED'/);
  assert.match(actions, /createTransferRequest\(\{ capability, aliasId, amountAtomic, idempotencyKey: key \}\)/);
  assert.doesNotMatch(actions, /settleTransfer|submitToProvider|approveTransfer/);
  assert.match(view, /Reviewing a movement does not reserve or move capital/);
  assert.doesNotMatch(actions, /\/v1\//);
  assert.doesNotMatch(actions, /circle|alchemy|stripe|supabase/i);
});

test('dashboard loading does not impersonate financial state', () => {
  const loading = read('app/dashboard/loading.tsx');
  assert.doesNotMatch(loading, /\$0|0\.00%|Total balance|Net worth/);
});

test('Overview suppresses freshness for unknown balances and omits empty attention sections', () => {
  const experience = read('components/product/OperatingExperience.tsx');
  const overview = experience.slice(
    experience.indexOf('export function OverviewExperience'),
    experience.indexOf('export function CapitalExperience'),
  );
  assert.match(overview, /balanceView.kind === 'ZERO' \|\| balanceView.kind === 'SINGLE' \|\| balanceView.kind === 'MULTIPLE' \? \([\s\S]*?<time/);
  assert.match(overview, /pendingTransfers.length > 0 \|\| unread.length > 0/);
});

test('Support topics link to existing authenticated destination pages', () => {
  const support = read('app/dashboard/support/page.tsx');
  const links = [...support.matchAll(/href: '([^']+)'/g)].map(([, href]) => href);
  assert.equal(links.length, 5);
  for (const href of links) assert.doesNotThrow(() => read(`app${href}/page.tsx`));
  assert.match(support, /<Link key={href} href={href}>/);
});
