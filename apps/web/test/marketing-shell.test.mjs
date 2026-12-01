import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = read('app/page.tsx');
const header = read('components/site-header.tsx');
const footer = read('components/site-footer.tsx');
const brand = read('components/brand.tsx');
const site = read('lib/content/site.ts');
const architecture = read('lib/content/public-architecture.ts');

test('homepage states the canonical capital proposition without fabricated financial proof', () => {
  assert.match(page, /Capital, intelligently managed\./);
  assert.match(
    page,
    /Connecting capital, commerce and opportunity/i,
  );
  assert.match(page, /Contact sales/);
  assert.match(page, /Explore solutions/);
  assert.match(page, /A described workflow does not establish live execution or settlement availability/);
  if (/ProductStage|InvestCollections/.test(page)) {
    assert.match(page, /Illustrative interface only\.[\s\S]*No customer balances, returns or performance data are[\s\S]*shown\./i);
  }
  assert.equal((page.match(/<h1/g) ?? []).length, 1);
  assert.doesNotMatch(
    page,
    /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|\bAUM\b|guaranteed returns?|customer count|testimonial/i,
  );
});

test('homepage exposes the four canonical product families and contextual intelligence', () => {
  for (const family of ['Capital', 'Treasury', 'Institutional', 'Intelligence'])
    assert.match(page, new RegExp(family, 'i'));
  for (const href of ['/capital', '/treasury', '/institutional', '/investments'])
    assert.match(page, new RegExp(href.replaceAll('/', '\\/')));
  assert.match(page, /PRODUCTS\.map/);
  assert.match(page, /COMMERCIAL_SOLUTIONS\.map/);
  assert.match(page, /Financial operations & intelligence/);
  assert.match(page, /DISCLOSURES\.general/);
});

test('public conversion keeps account actions separate from product discovery', () => {
  assert.match(site, /personalSignInUrl:\s*'https:\/\/app\.neptlium\.com\/auth\/sign-in'/);
  assert.match(site, /personalSignUpUrl:\s*'https:\/\/app\.neptlium\.com\/auth\/sign-up'/);
  assert.match(header, /SITE\.personalSignInUrl/);
  assert.match(page, /href="https:\/\/app\.neptlium\.com\/auth\/sign-up">Create a Capital account/);
  assert.match(header, /Contact sales/);
  assert.match(header, /command-primary-action/);
});

test('navigation exposes canonical product discovery hierarchy', () => {
  for (const domain of ['Products', 'Solutions', 'Institutional', 'Insights'])
    assert.match(architecture, new RegExp(`label: '${domain}'`));
  for (const capability of ['Capital','Portfolio','Investments','Treasury','Intelligence','Infrastructure'])
    assert.match(architecture, new RegExp(`label: '${capability}'`));
  assert.match(header, /NAVIGATION\.map/);
  assert.match(header, /aria-label="Primary navigation"/);
});

test('footer exposes canonical directory, legal and real status destinations', () => {
  for (const destination of ['Capital','Portfolio','Investments','Treasury','Intelligence','Infrastructure','Institutional','Security','Insights','Company','Privacy','Terms','Risk disclosure','Accessibility','Cookies'])
    assert.match(footer, new RegExp(destination));
  assert.match(footer, /SITE\.statusUrl/);
  assert.doesNotMatch(footer, /All systems operational/i);
});

test('canonical brand remains repository-authoritative', () => {
  assert.match(brand, /from '@neptlium\/ui'/);
  assert.match(brand, /NeptliumMark/);
  assert.doesNotMatch(brand, /<svg|<path|d="/);
});

test('marketing contains no privileged financial authority', () => {
  const marketing = `${page}\n${header}\n${footer}\n${architecture}`;
  assert.doesNotMatch(
    marketing,
    /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|\bAUM\b|customer count|transaction volume|testimonial|licensed|regulated partner/i,
  );
  assert.doesNotMatch(marketing, /guaranteed (?:return|profit|income)/i);
  assert.doesNotMatch(
    marketing,
    /SUPABASE_SERVICE_ROLE_KEY|createSupabaseAdminClient|STRIPE_SECRET_KEY|CIRCLE_API_KEY/,
  );
});
