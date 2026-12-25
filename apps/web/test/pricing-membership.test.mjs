import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { membershipCatalog, membershipPriceLabel } from '../../../packages/config/membership-catalog.ts';
import { PAGE_CONTEXT } from '../lib/content/page-context.ts';

const pricing = readFileSync(new URL('../app/pricing/page.tsx', import.meta.url), 'utf8');

test('pricing renders the shared NXN-COM-001 catalogue at the approved annual prices', () => {
  assert.match(pricing, /from '@neptlium\/config\/membership-catalog'/);
  assert.doesNotMatch(pricing, /\$\d/, 'pricing must not hardcode prices outside the shared catalogue');
  assert.equal(membershipCatalog.version, 'NXN-COM-001');
  assert.equal(membershipCatalog.currency, 'USD');
  assert.equal(membershipCatalog.interval, 'year');
  assert.deepEqual(
    membershipCatalog.plans.map(({ name, priceMinor }) => [name, membershipPriceLabel(priceMinor)]),
    [
      ['Essential', 'Free'],
      ['Premium', '$600 annually'],
      ['Private', '$1,500 annually'],
      ['Signature', '$2,500 annually'],
      ['Institutional', 'Custom contractual pricing'],
    ],
  );
});

test('membership is never purchasable from the public website', () => {
  assert.equal(membershipCatalog.availability, 'not_available');
  for (const plan of membershipCatalog.plans) assert.equal(plan.purchaseEnabled, false, plan.id);
  assert.match(pricing, /purchases and billing are unavailable/);
  assert.doesNotMatch(pricing, /checkout|stripe|subscribe|buy now|purchase now|upgrade/i);
  const context = JSON.stringify(PAGE_CONTEXT['/pricing']);
  assert.match(context, /not yet available to purchase/);
  assert.match(context, /no payment is taken/);
  assert.doesNotMatch(context, /does not establish public subscription tiers/);
});
