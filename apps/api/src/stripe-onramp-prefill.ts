import type { FinancialRepository } from './financial-repository.js';
import type { ProviderEnvironment } from './funding-domain.js';

/**
 * Server-only preparation boundary. This deliberately does not mint a session,
 * expose a customer endpoint, or grant permission to purchase. A future
 * approved orchestrator must establish policy, provider and destination
 * eligibility, persist the session association and reconcile delivery.
 */
export async function prepareStripeOnrampPrefill(
  repository: Pick<FinancialRepository, 'getFundingIntent' | 'getDepositRoute'>,
  input: {
    /** Derived from the authenticated Neptlium principal, never request data. */
    ownerId: string;
    fundingIntentId: string;
    /** Derived from the trusted provider runtime, never request data. */
    environment: ProviderEnvironment;
  },
): Promise<URLSearchParams> {
  const intent = await repository.getFundingIntent(input.ownerId, input.fundingIntentId);
  if (
    intent.ownerId !== input.ownerId ||
    intent.id !== input.fundingIntentId ||
    intent.environment !== input.environment ||
    intent.rail !== 'USDC_BASE' ||
    intent.asset !== 'USDC' ||
    intent.network !== 'BASE' ||
    intent.state !== 'AUTHORIZED'
  ) {
    throw new Error('Onramp funding intent is not eligible');
  }

  const route = await repository.getDepositRoute(input.ownerId, intent.id);
  if (
    !route ||
    route.ownerId !== input.ownerId ||
    route.fundingIntentId !== intent.id ||
    route.status !== 'active' ||
    route.asset !== intent.asset ||
    route.network !== intent.network ||
    route.memoOrTag !== null ||
    !/^0x[0-9a-fA-F]{40}$/.test(route.depositAddress) ||
    /^0x0{40}$/i.test(route.depositAddress)
  ) {
    throw new Error('Onramp destination is not eligible');
  }

  // Fixed pair and lock: the browser cannot override the destination or network.
  // Stripe will quote the purchase. Never infer fiat from atomic capital units.
  return new URLSearchParams({
    'wallet_addresses[base]': route.depositAddress,
    lock_wallet_address: 'true',
    source_currency: 'usd',
    destination_currency: 'usdc',
    destination_network: 'base',
    'destination_currencies[]': 'usdc',
    'destination_networks[]': 'base',
  });
}
