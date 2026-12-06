import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const home = read('app/page.tsx');
const homeElite = read('app/home-elite.module.css');
const personal = read('app/personal/page.tsx');
const business = read('app/business/page.tsx');
const platform = read('app/platform/page.tsx');
const insights = read('app/insights/page.tsx');
const security = read('app/security/page.tsx');
const company = read('app/company/page.tsx');
const system = read('app/unified-marketing.module.css');
const productVisuals = read('app/globals.css');
const surfaces = [home, personal, business, platform, company].join('\n');
const shell = read('app/globals.css');
const calibration = read('app/globals.css');
const layout = read('app/layout.tsx');
const header = read('components/site-header.tsx');
const mobile = read('components/mobile-navigation.tsx');
const footer = read('components/site-footer.tsx');
const site = read('lib/content/site.ts');
const architecture = read('lib/content/public-architecture.ts');

const surfacesFor = (source) =>
  [...source.matchAll(/data-npt-surface="([^"]+)"/g)].map((match) => match[1]);

test('homepage is a distinct brand story rather than a copied product index', () => {
  assert.equal((home.match(/<h1/g) ?? []).length, 1);
  for (const copy of [
    'Capital, intelligently managed',
    'Different needs. One financial perspective',
    'Built around your financial objectives',
    'Clarity before complexity',
    'Confidence starts with clarity',
    'Find the right direction for your finances',
  ])
    assert.match(home, new RegExp(copy, 'i'));
  assert.match(home, /<SolutionStories/);
  assert.match(home, /href="\/solutions"/);
  assert.doesNotMatch(
    home,
    /STEP ONE|STEP TWO|FEATURE 0[1-9]|POWERFUL FEATURES|EVERYTHING YOU NEED|HOW IT WORKS|THE FUTURE OF FINANCE/i,
  );
  assert.doesNotMatch(
    home,
    /\$[0-9]|[0-9]+(?:\.[0-9]+)?%|\bAUM\b|guaranteed returns?|projected returns?/i,
  );
  assert.doesNotMatch(home, /currently supported|not configured|capability unavailable/i);
  assert.match(homeElite, /font-size:\s*var\(--text-display-xl\)/);
  assert.match(homeElite, /@media\s*\(max-width:\s*760px\)/);
  assert.match(homeElite, /@media\s*\(max-width:\s*390px\)/);
  assert.match(homeElite, /prefers-reduced-motion:\s*reduce/);
});

test('authoritative semantic surfaces exist and major marketing routes do not collapse into one canvas', () => {
  for (const surface of ['carbon', 'white', 'ivory', 'cloud', 'mineral', 'mineral-light'])
    assert.match(surfaces, new RegExp(`data-npt-surface=['"]${surface}['"]`, 'i'));
  assert.match(home, /styles.tonal/);
  assert.match(homeElite, /var\(--color-surface-1\)/);
  for (const [name, source, required] of [
    ['personal', personal, ['ivory', 'white', 'cloud', 'mineral', 'carbon']],
    ['business', business, ['mineral', 'white', 'carbon', 'cloud', 'mineral-light']],
  ]) {
    const routeSurfaces = surfacesFor(source);
    for (const expected of required)
      assert.ok(routeSurfaces.includes(expected), `${name} must include ${expected}`);
    assert.ok(new Set(routeSurfaces).size >= 3, `${name} must remain visually multi-surface`);
  }
  for (const plane of ['paper', 'obsidian', 'platinum', 'institutional']) assert.match(company, new RegExp(`data-sovereign-plane="${plane}"`));
  assert.match(company, /id="our-approach"/);
  assert.match(security, /<EditorialPage/);
  assert.match(security, /Control starts with clear authority/);
  assert.match(security, /Login does not equal financial authority/);
});

test('personal and business journeys remain differentiated but share product truth', () => {
  assert.equal((personal.match(/<h1/g) ?? []).length, 0);
  assert.equal((business.match(/<h1/g) ?? []).length, 0);
  for (const copy of [
    'Neptlium Capital',
    'Capital',
    'Portfolio',
    'Allocation',
    'Activity',
    'Illustrative interface',
  ])
    assert.match(personal, new RegExp(copy, 'i'));
  for (const copy of [
    'Neptlium Treasury',
    'Treasury',
    'Payments',
    'Approvals',
    'Policies',
    'Risk',
    'Audit',
    'Intelligence without authority',
  ])
    assert.match(business, new RegExp(copy, 'i'));
  assert.match(business, /Illustrative|Developing|Concept/i);
  assert.doesNotMatch(business, /guaranteed|bank-grade|risk-free/i);
});

test('platform presents one shared financial core without generic card-only architecture', () => {
  for (const copy of [
    'Personal',
    'Business',
    'Identity',
    'Authority',
    'Evidence',
    'Reconciliation',
    'Audit',
  ])
    assert.match(platform, new RegExp(copy, 'i'));
  // Platform uses the shared Sovereign editorial composition rather than a route-local card system.
  assert.match(platform, /<EditorialPage/);
  assert.doesNotMatch(platform, /unified-marketing\.module\.css|data-npt-surface/);
});

test('insights uses a truthful editorial standard without invented publications', () => {
  assert.match(insights, /Editorial standard/i);
  assert.match(insights, /Publish when there is something worth understanding/i);
  assert.match(insights, /Current library/i);
  assert.match(insights, /Substantive authored Insights are not yet published/i);
  assert.match(insights, /Personal capital/i);
  assert.match(insights, /Treasury/i);
  assert.doesNotMatch(insights, /award-winning|featured in|as seen in|customer story/i);
});

test('canonical public navigation uses progressive product discovery', () => {
  for (const label of ['Solutions', 'Company', 'Institutional', 'Insights'])
    assert.match(architecture, new RegExp(label));
  for (const route of ['/capital','/portfolio','/investments','/treasury','/intelligence','/infrastructure'])
    assert.match(architecture, new RegExp(route.replaceAll('/', '\\\/')));
  assert.match(header, /Contact us/);
  assert.match(header, /SITE\.personalSignInUrl/);
  assert.match(header, /data-surface=/);
  assert.match(header, /window\.scrollY > 18/);
  assert.match(mobile, /document\.body\.style\.overflow = 'hidden'/);
  assert.match(mobile, /event\.key === 'Escape'/);
});

test('product destinations remain truthful while the footer is a complete directory', () => {
  assert.match(site, /personalAppUrl:\s*'https:\/\/app\.neptlium\.com'/);
  assert.match(site, /businessAppUrl:\s*'https:\/\/treasury\.neptlium\.com'/);
  assert.match(site, /payUrl:\s*'https:\/\/pay\.neptlium\.com'/);
  assert.match(site, /docsUrl:\s*'https:\/\/docs\.neptlium\.com'/);
  assert.match(footer, /Capital, intelligently managed/);
  assert.match(footer, /System status/);
  assert.match(footer, /NAVIGATION\.map/);
  assert.match(footer, /FOOTER_UTILITY_LINKS\.map/);
});

test('shared elite layout is responsive, reduced-motion aware, and product visuals bind globally', () => {
  assert.match(system, /@media\s*\(max-width:\s*1100px\)/);
  assert.match(system, /@media\s*\(max-width:\s*760px\)/);
  assert.match(system, /@media\s*\(max-width:\s*390px\)/);
  assert.doesNotMatch(layout, /elite-product-visuals\.css/);
  assert.match(read('app/globals.css'), /prefers-reduced-motion/);
  assert.match(read('../../packages/ui/src/styles/tokens.css'), /--motion-duration-normal/);
  assert.match(read('app/globals.css'), /--header-marketing/);
});

test('supporting public routes are calibrated back to the Geist-led production family', () => {
  assert.doesNotMatch(layout, /elite-route-calibration\.css/);
  assert.match(read('app/globals.css'), /font-family:\s*var\(--font/);
  assert.match(read('../../packages/ui/src/styles/tokens.css'), /--font-sans/);
});


test('marketing typography inherits Treasury sans authority without changing the brand asset', () => {
  assert.match(shell, /--font: var\(--font-sans\)/);
  assert.match(shell, /body \{ font-family: var\(--font-sans\); \}/);
  assert.match(shell, /--web-type-heading-track: -0\.047em/);
  assert.match(shell, /font-variant-numeric: tabular-nums/);
  assert.match(header, /<Brand \/>/);
  assert.match(header, /Contact us/);
  assert.match(header, /SITE\.personalSignInUrl/);
});


test('public typography inherits Treasury-aligned sans-serif without a competing serif display', () => {
  const visual = read('app/neptlium-visual-direction.css');
  assert.match(shell, /--font-display:\s*var\(--font-sans\)/);
  assert.match(visual, /--web-font-display:\s*var\(--font-sans\)/);
  assert.doesNotMatch(visual, /font-family:\s*var\(--font-display,\s*Iowan Old Style/);
});

test('canonical marketing surfaces preserve page variation under one token authority', () => {
  assert.match(homeElite, /var\(--color-canvas\)/);
  for (const surface of ['brand', 'product', 'editorial', 'operational', 'emphasis']) {
    assert.match(shell, new RegExp("data-web-surface='"+surface+"'"));
  }
  assert.match(mobile, /onClick=\{onClose\}/);
  assert.match(mobile, /aria-current=\{path === link.href/);
});
