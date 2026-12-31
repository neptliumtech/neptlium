import type { TransferAlias } from '../../lib/api/financial';

export function isReviewableDigitalDestination(alias: TransferAlias): boolean {
  return (
    (alias.destination_type === 'crypto_address' || alias.destination_type === 'wallet') &&
    alias.verification_state === 'verified' &&
    alias.activation_state === 'active'
  );
}

export function isCanonicalAtomicBalance(value: unknown): value is string {
  return typeof value === 'string' && /^\d+$/.test(value);
}

export function movementAmountAtomic(value: string, precision: number): bigint | null {
  if (!Number.isInteger(precision) || precision < 0 || precision > 36) return null;
  if (value.length > 80 || !/^\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > precision) return null;
  const atomic = BigInt(whole + fraction.padEnd(precision, '0'));
  return atomic > 0n ? atomic : null;
}
