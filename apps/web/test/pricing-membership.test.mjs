import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pricing = readFileSync(new URL('../app/pricing/page.tsx', import.meta.url), 'utf8');

test('pricing presents the NXN-COM-001 annual catalog exactly', () => {
  for (const [plan, price] of [
    ['Essential', 'No payment required'],
    ['Premium', '$600 per year'],
    ['Private', '$1,500 per year'],
    ['Signature', '$2,500 per year'],
    ['Institutional', 'Separately contracted'],
  ])
    assert.match(pricing, new RegExp(`title: '${plan}', body: '${price.replace(/[$.]/g, '\\$&')}`));
  assert.match(pricing, /USD/);
});

test('pricing never presents membership as purchasable or as an investment service', () => {
  assert.match(pricing, /not yet available to purchase/);
  assert.match(pricing, /no payment is taken/);
  assert.match(pricing, /does not provide custody, investment execution or automatic returns/);
  assert.doesNotMatch(pricing, /checkout|stripe|subscribe|buy now|purchase now|upgrade/i);
});
