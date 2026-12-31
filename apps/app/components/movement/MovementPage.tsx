import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import {
  getTransferActivity,
  getTransferAliases,
  getTransferCapabilities,
  getTransferRecord,
} from '@/lib/api/financial';
import { FinancialValue } from '@/components/product/ProductState';
import { MovementForm } from './MovementForm';
import { isReviewableDigitalDestination } from './review';

export async function MovementPage({
  intent,
  searchParams,
}: {
  readonly intent: 'transfer' | 'withdrawal';
  readonly searchParams: Promise<{ record?: string | string[] }>;
}) {
  await requireUser();
  const { record } = await searchParams;
  const href = intent === 'transfer' ? '/dashboard/transfer' : '/dashboard/withdrawals';
  const title = intent === 'transfer' ? 'Transfer' : 'Withdraw';
  if (record !== undefined) {
    const item =
      typeof record === 'string' && /^[\da-f-]{36}$/i.test(record)
        ? await getTransferRecord(record).catch(() => null)
        : null;
    return (
      <div className="op-stack">
        <header className="op-page-header">
          <h1>Movement details</h1>
          <Link className="op-button" href={href}>
            Back to {title.toLowerCase()}
          </Link>
        </header>
        <section className="op-panel" aria-label="Transaction record">
          {item ? (
            <dl className="op-row-list">
              <div className="op-data-row">
                <dt>Reference</dt>
                <dd className="min-w-0 break-all">{item.id}</dd>
              </div>
              <div className="op-data-row">
                <dt>Status</dt>
                <dd className="capitalize">{item.state.toLowerCase().replaceAll('_', ' ')}</dd>
              </div>
              <div className="op-data-row">
                <dt>Amount</dt>
                <dd>
                  <FinancialValue
                    asset={item.asset}
                    valueAtomic={item.amount_atomic}
                    decimals={item.decimals ?? null}
                  />
                </dd>
              </div>
              <div className="op-data-row">
                <dt>Network</dt>
                <dd>{item.network ?? 'Not reported'}</dd>
              </div>
              <div className="op-data-row">
                <dt>Last updated</dt>
                <dd>
                  <time dateTime={item.updated_at}>{item.updated_at.slice(0, 10)}</time>
                </dd>
              </div>
            </dl>
          ) : (
            <p>This movement record could not be loaded.</p>
          )}
        </section>
      </div>
    );
  }

  const [capabilities, aliases, history] = await Promise.allSettled([
    getTransferCapabilities(),
    getTransferAliases(),
    getTransferActivity(),
  ]);
  return (
    <div className="op-stack">
      <header className="op-page-header">
        <div>
          <h1>{title}</h1>
          <p>
            Review a movement from your Personal Capital account. Submission is currently
            unavailable.
          </p>
        </div>
        <Link className="op-button" href="/dashboard/capital-account">
          Capital account
        </Link>
      </header>
      {capabilities.status === 'fulfilled' && aliases.status === 'fulfilled' ? (
        <MovementForm
          intent={intent}
          capabilities={capabilities.value.capabilities}
          destinations={aliases.value.data.filter(isReviewableDigitalDestination)}
        />
      ) : (
        <section className="op-panel">
          <h2>Movement details unavailable</h2>
          <p>We could not load the current routes or saved destinations.</p>
          <a className="op-button mt-4" href={href}>
            Try again
          </a>
        </section>
      )}
      <section className="op-panel" aria-labelledby="movement-history">
        <h2 id="movement-history">Recent movement history</h2>
        <p className="text-sm text-text-secondary">Shows up to 100 recent movement records.</p>
        {history.status === 'rejected' ? (
          <p>We could not load your movement history.</p>
        ) : history.value.data.length === 0 ? (
          <p>No movement records yet.</p>
        ) : (
          <ul className="op-row-list mt-4">
            {history.value.data.map((item) => (
              <li key={item.id}>
                <Link
                  className="op-data-row min-h-11 w-full"
                  href={{ pathname: href, query: { record: item.id } }}
                >
                  <span>
                    <strong>
                      <FinancialValue
                        asset={item.asset}
                        valueAtomic={item.amount_atomic}
                        decimals={item.decimals ?? null}
                      />
                    </strong>
                    <small>
                      <time dateTime={item.updated_at}>{item.updated_at.slice(0, 10)}</time>
                    </small>
                  </span>
                  <span className="capitalize">
                    {item.state.toLowerCase().replaceAll('_', ' ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
