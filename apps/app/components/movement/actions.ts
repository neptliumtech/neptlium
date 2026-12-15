'use server';

import { ApiClientError } from '@/lib/api/client';
import {
  getCanonicalBalances,
  getTransferAliases,
  getTransferCapabilities,
} from '@/lib/api/financial';
import { movementAmountAtomic } from './review';

export type MovementReview =
  | { readonly state: 'idle' }
  | { readonly state: 'error'; readonly message: string }
  | {
      readonly state: 'review';
      readonly asset: string;
      readonly network: string;
      readonly destination: string;
      readonly amountAtomic: string;
      readonly availableAtomic: string;
      readonly decimals: number;
    };

export async function reviewMovement(
  _previous: MovementReview,
  input: FormData,
): Promise<MovementReview> {
  const capabilityCode = input.get('capability');
  const destinationId = input.get('destination');
  const amount = input.get('amount');
  if (
    typeof amount !== 'string' ||
    typeof capabilityCode !== 'string' ||
    typeof destinationId !== 'string'
  ) {
    return {
      state: 'error',
      message: 'Choose an asset, network and destination, then enter an amount.',
    };
  }

  try {
    const [capabilities, aliases, balances] = await Promise.all([
      getTransferCapabilities(),
      getTransferAliases(),
      getCanonicalBalances(),
    ]);
    const route = capabilities.capabilities.find(({ code }) => code === capabilityCode);
    if (!route)
      return { state: 'error', message: 'Choose an available asset and network for review.' };
    const destination = aliases.data.find(
      (alias) =>
        alias.id === destinationId &&
        alias.destination_type === 'crypto_address' &&
        alias.verification_state === 'verified' &&
        alias.activation_state === 'active',
    );
    if (!destination)
      return { state: 'error', message: 'Choose a verified, active digital asset destination.' };

    const balance = balances.balances.find(
      (item) =>
        item.asset === route.asset && item.network?.toUpperCase() === route.network.toUpperCase(),
    );
    const decimals = balance?.atomic_precision ?? balance?.decimals;
    if (!balance || decimals == null || !/^\d+$/.test(balance.available_atomic)) {
      return {
        state: 'error',
        message: 'An available balance could not be verified for this asset and network.',
      };
    }
    const amountAtomic = movementAmountAtomic(amount.trim(), decimals);
    if (amountAtomic === null) {
      return {
        state: 'error',
        message: `Enter a positive amount with up to ${decimals} decimal places.`,
      };
    }
    if (amountAtomic > BigInt(balance.available_atomic)) {
      return { state: 'error', message: 'The amount exceeds your available balance.' };
    }
    return {
      state: 'review',
      asset: route.asset,
      network: route.network,
      destination: destination.alias,
      amountAtomic: amountAtomic.toString(),
      availableAtomic: balance.available_atomic,
      decimals,
    };
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return {
        state: 'error',
        message: 'Your session expired. Sign in again to review this movement.',
      };
    }
    return { state: 'error', message: 'We could not verify the movement details. Try again.' };
  }
}
