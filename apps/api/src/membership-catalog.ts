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
