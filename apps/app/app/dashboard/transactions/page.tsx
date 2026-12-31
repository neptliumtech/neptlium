import { TransactionList } from './TransactionList';
import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { getCanonicalBalances, getFundingActivity, getTransferActivity } from '@/lib/api/financial';
import {
  FinancialValue,
  ProductStateBadge,
  ProductStateMessage,
} from '@/components/product/ProductState';
import { capitalBalanceView, governedDecimals } from '@/components/product/capital-balance';

function stateFor(value: string) {
  if (
    value === 'AVAILABLE' ||
    value === 'RECONCILED' ||
    value === 'SETTLED' ||
    value === 'RESERVED'
  )
    return value;
  if (['FAILED', 'RETURNED', 'REVERSED', 'DISCREPANCY', 'REJECTED'].includes(value))
    return 'ERROR' as const;
  if (value === 'PENDING_APPROVAL') return 'REQUIRES_APPROVAL' as const;
  if (['CANCELLED', 'CANCELED'].includes(value)) return 'UNAVAILABLE' as const;
  return 'PENDING' as const;
}

function guidance(state: string) {
  switch (state) {
    case 'SETTLED':
      return 'Settlement recorded. Reconciliation has not been confirmed.';
    case 'RECONCILED':
      return 'Reconciliation recorded. Check your account for available funds.';
    case 'AVAILABLE':
      return 'Funds were marked available. Check the latest balance before spending.';
    case 'FAILED':
    case 'RETURNED':
    case 'REVERSED':
    case 'DISCREPANCY':
    case 'REJECTED':
      return 'Check your balance and keep the reference for support before trying again.';
    case 'CANCELLED':
    case 'CANCELED':
      return 'Cancellation recorded. Check your balance before starting another request.';
    default:
      return 'Check for updates before repeating this request.';
  }
}

export default async function TransactionsPage() {
  await requireUser();
  const [funding, transfers, summary] = await Promise.allSettled([
    getFundingActivity(),
    getTransferActivity(),
    getCanonicalBalances(),
  ]);
  const balances =
    summary.status === 'fulfilled' &&
    capitalBalanceView({ state: 'READY', data: summary.value }).kind !== 'UNAVAILABLE'
      ? summary.value.balances
      : undefined;
  const missing = [
    funding.status === 'rejected' && 'Deposit history',
    transfers.status === 'rejected' && 'Transfer history',
    !balances && 'Amount precision',
  ].filter(Boolean);
  const rows = [
    ...(funding.status === 'fulfilled'
      ? funding.value.data.map((item) => ({ ...item, type: 'Deposit' }))
      : []),
    ...(transfers.status === 'fulfilled'
      ? transfers.value.data.map((item) => ({ ...item, type: 'Transfer' }))
      : []),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return (
    <div className="op-stack">
      <header>
        <Link href="/dashboard/capital-account#activity" className="op-button">
          Back to Capital Account
        </Link>
        <h1 className="mt-4">Capital activity</h1>
        <p className="mt-1 text-sm text-text-muted">
          Recent deposit and transfer requests. Open a record for its reference and current status.
        </p>
      </header>
      {missing.length > 0 && (
        <div className="op-panel">
          <div role="status">
            {missing.map((label) => (
              <p key={String(label)}>{label} unavailable.</p>
            ))}
          </div>
          <a className="op-button" href="/dashboard/transactions">
            Reload activity
          </a>
        </div>
      )}
      {rows.length === 0 && funding.status === 'fulfilled' && transfers.status === 'fulfilled' && (
        <ProductStateMessage state="NO_ACTIVITY" title="No capital activity yet">
          No deposits or transfers are recorded.
        </ProductStateMessage>
      )}
      {rows.length > 0 && (
        <TransactionList
          partial={funding.status === 'rejected' || transfers.status === 'rejected'}
          records={rows.map((row) => {
            const matches = balances?.filter(
              (balance) => balance.asset === row.asset && balance.network === row.network,
            );
            const decimals = governedDecimals(matches?.length === 1 ? matches[0] : undefined);
            return {
              id: row.id,
              type: row.type,
              asset: row.asset,
              network: row.network ?? row.rail,
              state: row.state,
              details: (
                <details className="op-panel min-w-0" key={row.type + ':' + row.id}>
                  <summary className="cursor-pointer py-2">
                    <strong>
                      {row.type} · {row.asset} · {row.network ?? row.rail}
                    </strong>
                    <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                      {row.amount_atomic == null ? (
                        'Amount not reported'
                      ) : decimals === null ||
                        typeof row.amount_atomic !== 'string' ||
                        !/^\d+$/.test(row.amount_atomic) ? (
                        'Amount unavailable'
                      ) : (
                        <FinancialValue
                          className="break-all"
                          valueAtomic={row.amount_atomic}
                          asset={row.asset}
                          decimals={decimals}
                        />
                      )}
                      <ProductStateBadge state={stateFor(row.state)}>
                        {row.state.replaceAll('_', ' ')}
                      </ProductStateBadge>
                      <time dateTime={row.updated_at}>
                        Updated {new Date(row.updated_at).toUTCString()}
                      </time>
                    </span>
                  </summary>
                  <div className="mt-2 space-y-2 border-t border-border-hairline py-3 text-sm">
                    <p className="break-all">Reference: {row.id}</p>
                    <time dateTime={row.created_at}>
                      Created {new Date(row.created_at).toUTCString()}
                    </time>
                    <p>{guidance(row.state)}</p>
                    <Link href="/dashboard/capital-account#capital-state" className="op-button">
                      Check balances
                    </Link>
                  </div>
                </details>
              ),
            };
          })}
        />
      )}
    </div>
  );
}
