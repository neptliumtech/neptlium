import assert from 'node:assert/strict';
import test from 'node:test';
import { membershipCatalog, membershipPriceLabel } from '@neptlium/config/membership-catalog';

test('proposed replacement catalogue is accessible and cannot be purchased', () => {
  assert.equal(membershipCatalog.version, 'NXN-COM-002');
  assert.equal(membershipCatalog.currency, 'USD');
  assert.equal(membershipCatalog.availability, 'not_available');
  assert.deepEqual(
    membershipCatalog.plans.map(({ id, monthlyPriceMinor, annualPriceMinor, purchaseEnabled }) => [
      id,
      monthlyPriceMinor,
      annualPriceMinor,
      membershipPriceLabel(monthlyPriceMinor, annualPriceMinor),
      purchaseEnabled,
    ]),
    [
      ['essential', 0, 0, 'Free', false],
      ['plus', 900, 9000, '$9 monthly or $90 annually', false],
      ['pro', 1900, 19000, '$19 monthly or $190 annually', false],
      ['institutional', null, null, 'Custom contractual pricing', false],
    ],
  );
  assert.ok(
    membershipCatalog.plans
      .filter((plan) => plan.monthlyPriceMinor > 0)
      .every((plan) => plan.annualPriceMinor === 10 * plan.monthlyPriceMinor),
  );
});
