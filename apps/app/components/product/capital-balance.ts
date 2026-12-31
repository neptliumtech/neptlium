import type { CanonicalBalance, CanonicalBalancesResponse } from '@/lib/api/financial';
import type { Projection } from '@/lib/product/bootstrap-types';

/**
 * Display state for the customer's Capital balance, derived only from the
 * canonical balances contract (docs/financial/CANONICAL_BALANCES.md). Anything
 * missing, failed or internally inconsistent is UNAVAILABLE; only a contract
 * version 2 ZERO with a ZERO_LEDGER valuation is shown as a currency zero.
 */
export type CapitalBalanceView =
  | { readonly kind: 'UNAVAILABLE' }
  | { readonly kind: 'NOT_INITIALIZED' }
  | { readonly kind: 'ZERO'; readonly display: string }
  | { readonly kind: 'SINGLE'; readonly balance: CanonicalBalance }
  | { readonly kind: 'MULTIPLE'; readonly balances: readonly CanonicalBalance[] };

const unavailable: CapitalBalanceView = { kind: 'UNAVAILABLE' };

function isZero(balance: CanonicalBalance) {
  return [
    balance.total_atomic,
    balance.available_atomic,
    balance.reserved_atomic,
    balance.pending_atomic,
    balance.restricted_atomic,
  ].every((value) => value === '0');
}

/** Formats an integer amount of currency minor units, e.g. ('0', 2, 'USD') → '$0.00'. */
export function formatReportingMinor(
  minor: string,
  decimals: number,
  currency: string,
): string | null {
  if (!/^\d+$/.test(minor) || !Number.isInteger(decimals) || decimals < 0 || decimals > 6)
    return null;
  if (!/^[A-Z]{3}$/.test(currency)) return null;
  const padded = minor.padStart(decimals + 1, '0');
  const whole = (decimals ? padded.slice(0, -decimals) : padded).replace(/^0+(?=\d)/, '');
  const fraction = decimals ? `.${padded.slice(-decimals)}` : '';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency === 'USD' ? '$' : `${currency} `}${grouped}${fraction}`;
}

export function capitalBalanceView(
  projection: Projection<CanonicalBalancesResponse>,
): CapitalBalanceView {
  if (projection.state !== 'READY') return unavailable;
  const response = projection.data;
  if (
    response?.source !== 'NEPTLIUM_CANONICAL_LEDGER' ||
    !Array.isArray(response.balances) ||
    !response.balances.every(validBalance)
  )
    return unavailable;
  switch (response.state) {
    // EMPTY is the version 1 shape; it never meant an established zero.
    case 'EMPTY':
    case 'NOT_INITIALIZED':
      return response.balances.length === 0 ? { kind: 'NOT_INITIALIZED' } : unavailable;
    case 'ZERO': {
      const reporting = response.reporting;
      if (
        response.contract_version !== 2 ||
        reporting?.valuation !== 'ZERO_LEDGER' ||
        reporting.total_minor !== '0' ||
        !response.balances.every(isZero)
      )
        return unavailable;
      const display = formatReportingMinor('0', reporting.decimals, reporting.currency);
      return display ? { kind: 'ZERO', display } : unavailable;
    }
    case 'VALUE':
      if (response.balances.every(isZero)) return unavailable;
      return response.balances.length === 1
        ? { kind: 'SINGLE', balance: response.balances[0]! }
        : { kind: 'MULTIPLE', balances: response.balances };
    default:
      return unavailable;
  }
}

function validBalance(balance: CanonicalBalance) {
  if (
    !balance ||
    typeof balance.asset !== 'string' ||
    !balance.asset ||
    !(balance.network === null || typeof balance.network === 'string')
  )
    return false;
  const parts = [
    balance.available_atomic,
    balance.reserved_atomic,
    balance.pending_atomic,
    balance.restricted_atomic,
  ];
  if (
    ![balance.total_atomic, ...parts].every(
      (value) => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value),
    )
  )
    return false;
  return parts.reduce((sum, value) => sum + BigInt(value), 0n) === BigInt(balance.total_atomic);
}

export function governedDecimals(balance: CanonicalBalance | undefined) {
  const decimals = balance?.decimals;
  return typeof decimals === 'number' &&
    Number.isInteger(decimals) &&
    decimals >= 0 &&
    decimals <= 78 &&
    (balance?.atomic_precision === undefined || balance.atomic_precision === decimals)
    ? decimals
    : null;
}

/** Compute each bucket from its own ledger component. A residual is never pending money. */
export function capitalBreakdown(balance: CanonicalBalance) {
  if (!validBalance(balance) || balance.total_atomic === '0') return [];
  const total = BigInt(balance.total_atomic);
  const fields = [
    ['Available', 'available_atomic'],
    ['Reserved', 'reserved_atomic'],
    ['Pending', 'pending_atomic'],
    ['Restricted', 'restricted_atomic'],
  ] as const;
  return fields.map(([label, field]) => {
    const amount = BigInt(balance[field]);
    const percent = Number((amount * 10000n) / total) / 100;
    const display =
      amount > 0n && amount * 1000n < total
        ? '<0.1%'
        : amount < total && amount * 1000n > 999n * total
          ? '>99.9%'
          : (Number((amount * 1000n + total / 2n) / total) / 10).toFixed(1) + '%';
    return { label, field, percent, display };
  });
}

/** Local review only. Neither destination eligibility nor a fee quote is implied. */
export function reviewMovementAmount(input: string, balance: CanonicalBalance | undefined) {
  if (!input)
    return {
      kind: 'EMPTY',
      message: 'Enter an amount to compare it with your available balance.',
    } as const;
  if (input.length > 158 || !/^\d+(?:\.\d+)?$/.test(input))
    return {
      kind: 'INVALID',
      message: 'Use digits and a decimal point only, such as 1.25.',
    } as const;
  const decimals = governedDecimals(balance);
  if (!balance || !validBalance(balance) || decimals === null)
    return {
      kind: 'UNKNOWN',
      message: 'Available balance or asset precision unavailable for this route.',
    } as const;
  const [whole, fraction = ''] = input.split('.');
  if (fraction.length > decimals)
    return {
      kind: 'INVALID',
      message: decimals ? `Use no more than ${decimals} decimal places.` : 'Use whole units only.',
    } as const;
  const amount = BigInt(whole + fraction.padEnd(decimals, '0'));
  if (!amount) return { kind: 'INVALID', message: 'Enter an amount greater than zero.' } as const;
  const remaining = BigInt(balance.available_atomic) - amount;
  if (remaining < 0n)
    return {
      kind: 'INVALID',
      message: 'Amount exceeds the available balance before fees.',
    } as const;
  return {
    kind: 'REVIEW',
    message: 'Estimated remaining balance before fees',
    amount: amount.toString(),
    remaining: remaining.toString(),
  } as const;
}
