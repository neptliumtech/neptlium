import assert from 'node:assert/strict';
import test from 'node:test';
import { membershipCatalog, membershipPriceLabel } from '@neptlium/config/membership-catalog';

test('both customer surfaces use the approved annual commercial catalogue', () => {
  assert.equal(membershipCatalog.version, 'NXN-COM-001');
  assert.equal(membershipCatalog.currency, 'USD');
  assert.equal(membershipCatalog.interval, 'year');
  assert.equal(membershipCatalog.availability, 'not_available');
  assert.deepEqual(
    membershipCatalog.plans.map(({ name, priceMinor, purchaseEnabled }) => [
      name,
      membershipPriceLabel(priceMinor),
      purchaseEnabled,
    ]),
    [
      ['Essential', 'Free', false],
      ['Premium', '$600 annually', false],
      ['Private', '$1,500 annually', false],
      ['Signature', '$2,500 annually', false],
      ['Institutional', 'Custom contractual pricing', false],
    ],
  );
});
