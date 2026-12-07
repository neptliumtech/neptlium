/**
 * NXN-COM-001 annual membership tiers, presented as information only.
 *
 * There is no billing in Neptlium Wealth: no tier can be purchased, no payment is taken
 * and no server-owned membership state exists yet, so a customer's current tier is never
 * inferred here. Tier benefits are omitted until an authoritative source publishes them.
 */
export interface MembershipTier {
  readonly id: 'essential' | 'premium' | 'private' | 'signature' | 'institutional';
  readonly name: string;
  readonly price: string;
  readonly period: string;
}

export const membershipTiers: readonly MembershipTier[] = [
  { id: 'essential', name: 'Essential', price: 'Free', period: 'No payment required' },
  { id: 'premium', name: 'Premium', price: '$600', period: 'per year' },
  { id: 'private', name: 'Private', price: '$1,500', period: 'per year' },
  { id: 'signature', name: 'Signature', price: '$2,500', period: 'per year' },
  { id: 'institutional', name: 'Institutional', price: 'Custom', period: 'Agreed directly with Neptlium' },
];
