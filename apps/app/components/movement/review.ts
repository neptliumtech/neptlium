export function movementAmountAtomic(value: string, precision: number): bigint | null {
  if (!Number.isInteger(precision) || precision < 0 || precision > 36) return null;
  if (value.length > 80 || !/^\d+(?:\.\d+)?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > precision) return null;
  const atomic = BigInt(whole + fraction.padEnd(precision, '0'));
  return atomic > 0n ? atomic : null;
}
