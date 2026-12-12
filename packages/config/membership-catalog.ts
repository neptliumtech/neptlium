/** NXN-COM-001: approved commercial design, deliberately not a purchasable offer. */
export const membershipCatalog = {
  version: 'NXN-COM-001',
  currency: 'USD',
  interval: 'year',
  availability: 'not_available',
  plans: [
    { id: 'essential', name: 'Essential', priceMinor: 0, purchaseEnabled: false },
    { id: 'premium', name: 'Premium', priceMinor: 60000, purchaseEnabled: false },
    { id: 'private', name: 'Private', priceMinor: 150000, purchaseEnabled: false },
    { id: 'signature', name: 'Signature', priceMinor: 250000, purchaseEnabled: false },
    { id: 'institutional', name: 'Institutional', priceMinor: null, purchaseEnabled: false },
  ],
} as const;

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: membershipCatalog.currency,
  maximumFractionDigits: 0,
});

export function membershipPriceLabel(priceMinor: number | null): string {
  if (priceMinor === null) return 'Custom contractual pricing';
  if (priceMinor === 0) return 'Free';
  return `${usd.format(priceMinor / 100)} annually`;
}
