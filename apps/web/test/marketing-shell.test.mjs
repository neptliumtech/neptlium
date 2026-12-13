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
  assert.match(page, /Contact us/);
  assert.match(page, /Explore products/);
  assert.match(page, /DISCLOSURES\.business/);
  if (/ProductStage|InvestCollections/.test(page)) {
    assert.match(page, /Conceptual industry imagery\.[\s\S]*No actual companies, customer holdings, returns or investment availability are[\s\S]*represented\./i);
  }
  assert.equal((page.match(/<h1/g) ?? []).length, 1);
  assert.doesNotMatch(
    page,
    /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|\bAUM\b|guaranteed returns?|customer count|testimonial/i,
  );
});

test('homepage delegates two products and planned institutional storytelling to the shared platform index', () => {
  assert.match(page, /<PlatformIndex/);
  const index = read('components/platform-index.tsx');
  assert.match(index, /PUBLIC_OFFERINGS/);
  assert.match(index, /Planned/);
  assert.doesNotMatch(page, /COMMERCIAL_SOLUTIONS\.map/);
  assert.match(page, /Trust and responsibility/);
  assert.match(page, /DISCLOSURES\.general/);
});

test('public conversion keeps account actions separate from product discovery', () => {
  assert.match(site, /personalSignInUrl:\s*'https:\/\/app\.neptlium\.com\/auth\/sign-in'/);
  assert.match(site, /personalSignUpUrl:\s*'https:\/\/app\.neptlium\.com\/auth\/sign-up'/);
  assert.match(header, /SITE\.personalSignInUrl/);
  assert.doesNotMatch(page, /auth\/sign-up/);
  assert.match(header, /Contact us/);
  assert.match(header, /command-primary-action/);
});

test('navigation exposes canonical product discovery hierarchy', () => {
  for (const domain of ['Products', 'Solutions', 'Resources', 'Company', 'Institutional', 'Insights'])
    assert.match(architecture, new RegExp(`label: '${domain}'`));
  for (const capability of ['Capital','Portfolio','Investments','Treasury','Intelligence','Infrastructure'])
    assert.match(architecture, new RegExp(`label: '${capability}'`));
  assert.match(header, /NAVIGATION\.map/);
  assert.match(header, /aria-label="Primary navigation"/);
});

test('footer exposes canonical directory, legal and real status destinations', () => {
  assert.match(footer, /NAVIGATION\.map/);
  assert.match(footer, /FOOTER_UTILITY_LINKS\.map/);
  for (const destination of ['Privacy','Terms','Risk disclosure','Accessibility','Cookies'])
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
