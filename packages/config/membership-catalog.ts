/** NXN-COM-002: proposed replacement for NXN-COM-001. Not a purchasable offer. */
export const membershipCatalog = {
  version: 'NXN-COM-002',
  currency: 'USD',
  availability: 'not_available',
  plans: [
    {
      id: 'essential',
      name: 'Essential',
      monthlyPriceMinor: 0,
      annualPriceMinor: 0,
      purchaseEnabled: false,
      description: 'Core account access and financial tools.',
    },
    {
      id: 'plus',
      name: 'Plus',
      monthlyPriceMinor: 900,
      annualPriceMinor: 9000,
      purchaseEnabled: false,
      description: 'Enhanced portfolio insights, reporting and analytical tools.',
    },
    {
      id: 'pro',
      name: 'Pro',
      monthlyPriceMinor: 1900,
      annualPriceMinor: 19000,
      purchaseEnabled: false,
      description: 'Advanced intelligence, portfolio analysis and productivity tools.',
    },
    {
      id: 'institutional',
      name: 'Institutional',
      monthlyPriceMinor: null,
      annualPriceMinor: null,
      purchaseEnabled: false,
      description: 'Enterprise integrations, treasury software and organizational requirements.',
    },
  ],
} as const;

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: membershipCatalog.currency,
  maximumFractionDigits: 0,
});

export function membershipPriceLabel(
  monthlyMinor: number | null,
  annualMinor: number | null,
): string {
  if (monthlyMinor === null || annualMinor === null) return 'Custom contractual pricing';
  if (monthlyMinor === 0 && annualMinor === 0) return 'Free';
  return `${usd.format(monthlyMinor / 100)} monthly or ${usd.format(annualMinor / 100)} annually`;
}
