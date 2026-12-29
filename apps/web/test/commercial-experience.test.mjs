import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ACCESS_PATHS, COMMERCIAL_TERMS } from '../lib/content/commercial-access.ts';
import { NAVIGATION, FOOTER_NAVIGATION, PUBLIC_OFFERINGS, ROUTE_POLICY, INDEXABLE_ROUTES } from '../lib/content/public-architecture.ts';
import { PLAN_FAMILIES } from '../lib/content/invest.ts';
import { SITE } from '../lib/content/site.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('account paths are audience bound and commercial conditions confer no entitlement', () => {
  assert.deepEqual(ACCESS_PATHS.map(item => item.audience), ['Capital', 'Treasury', 'Institutional']);
  assert.equal(ACCESS_PATHS[0].action.href, SITE.personalSignUpUrl);
  assert.equal(ACCESS_PATHS[1].action.href, '/contact#treasury');
  assert.equal(ACCESS_PATHS[1].secondary.href, SITE.businessAppUrl);
  assert.equal(ACCESS_PATHS[2].action.href, '/contact#institutional');
  assert.deepEqual(COMMERCIAL_TERMS.map(item => item.id), ['memberships', 'offers', 'investments', 'business']);
  assert.ok(COMMERCIAL_TERMS.every(item => !('price' in item) && !('checkout' in item) && !('purchaseEnabled' in item) && !!item.status));
  assert.doesNotMatch(JSON.stringify(COMMERCIAL_TERMS), /\$\d|\d+%|guaranteed returns?/i);
  assert.equal(ROUTE_POLICY['/pricing'], 'public-supporting-noindex');
  assert.ok(!INDEXABLE_ROUTES.includes('/pricing'));
});

test('commercial information is reachable without creating a new product or purchase route', () => {
  assert.ok(NAVIGATION[1].links.some(item => item.href === '/pricing'));
  assert.ok(FOOTER_NAVIGATION.find(item => item.label === 'Company').links.some(item => item.href === '/pricing'));
  assert.match(read('app/page.tsx'), /<CommercialAccessSummary/);
  assert.match(read('app/pricing/page.tsx'), /<AccessPaths[\s\S]*?<CommercialTerms/);
  assert.match(read('app/pricing/page.tsx'), /index: false/);
  assert.doesNotMatch(read('app/pricing/page.tsx') + read('components/commercial-access.tsx'), /<form|fetch\(|href=["'].*checkout|Buy now|Subscribe now/i);
});

test('commercial directory displays classified inquiry topics and no additional products', () => {
  const topics = PUBLIC_OFFERINGS.filter(item => item.classification === 'commercial inquiry');
  assert.equal(topics.length, 7);
  assert.ok(topics.every(item => item.availability === 'inquiry-only'));
  assert.match(read('app/solutions/page.tsx'), /<SolutionDirectory/);
  assert.match(read('components/solution-directory.tsx'), /classification === 'commercial inquiry'/);
  assert.match(read('components/solution-directory.tsx'), /not a catalogue of purchasable services/);
});

test('investment concepts compare objectives and material risks without modeled performance', () => {
  assert.deepEqual(PLAN_FAMILIES.map(item => item.name), ['Reserve', 'Income', 'Balanced', 'Growth']);
  assert.ok(PLAN_FAMILIES.every(item => item.context && item.considerations));
  assert.match(read('app/investments/page.tsx'), /Proposed · Not available/);
  assert.match(read('app/investments/page.tsx'), /Costs and liquidity/);
  assert.match(read('app/investments/page.tsx'), /Not established for this proposed concept/);
});

test('workflow illustration is non-executing and has a reduced-motion-safe layout', () => {
  const source = read('components/workflow-illustration.tsx');
  assert.match(source, /Illustrative workflow/);
  assert.match(source, /not a live account, transaction/);
  assert.doesNotMatch(source, /\$\d|fetch\(|<form|<img|<canvas/);
  assert.match(read('components/financial-journey.tsx'), /<WorkflowIllustration audience=\{art\}/);
  assert.match(read('app/home-elite.module.css'), /prefers-reduced-motion: no-preference/);
});
