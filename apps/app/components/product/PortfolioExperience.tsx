'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Input, Label } from '@neptlium/ui';
import type { CanonicalBalance } from '@/lib/api/financial';
import { FinancialValue } from './ProductState';
import { useProductBootstrap } from './ProductBootstrapProvider';

const portfolioPath = '/dashboard/portfolio';

function BalanceAmount({
  balance,
  amount,
}: {
  readonly balance: CanonicalBalance;
  readonly amount: string;
}) {
  const { decimals } = balance;
  if (
    decimals === null ||
    !Number.isInteger(decimals) ||
    typeof amount !== 'string' ||
    !/^\d+$/.test(amount)
  ) {
    return <span>Amount unavailable</span>;
  }
  return <FinancialValue asset={balance.asset} valueAtomic={amount} decimals={decimals} />;
}

export function PortfolioExperience({ selectedAsset }: { readonly selectedAsset: string | null }) {
  const { snapshot } = useProductBootstrap();
  const [search, setSearch] = useState('');
  const summary = snapshot.balanceSummary.state === 'READY' ? snapshot.balanceSummary.data : null;
  const positions = summary?.balances.filter(({ digital_asset }) => digital_asset != null) ?? [];
  const unclassified = summary?.balances.filter(({ digital_asset }) => digital_asset == null) ?? [];
  const selected = positions.filter(({ asset }) => asset === selectedAsset);
  const name = selected[0]?.digital_asset?.name;
  const reloadPath = selectedAsset
    ? `${portfolioPath}?asset=${encodeURIComponent(selectedAsset)}`
    : portfolioPath;
  const term = search.trim().toLowerCase();
  const matching = positions.filter(({ asset, network, digital_asset }) =>
    [asset, network, digital_asset?.name].some((value) => value?.toLowerCase().includes(term)),
  );

  return (
    <div className="op-stack">
      <header className="op-page-header">
        <div>
          <h1>{name ?? 'Digital asset portfolio'}</h1>
          <p>
            {name
              ? `Recorded ${selectedAsset} balances by network.`
              : 'Review digital asset balances recorded in your Personal account.'}
          </p>
        </div>
        <div className="op-header-actions">
          {selectedAsset && (
            <Link className="op-button" href={portfolioPath}>
              Back to portfolio
            </Link>
          )}
          <Link className="op-button" href="/dashboard/deposit/crypto">
            Deposit options
          </Link>
          <Link className="op-button" href="/dashboard/withdrawals">
            Review a withdrawal
          </Link>
        </div>
      </header>
      {!summary ? (
        <section className="op-panel">
          <h2>Digital asset balances unavailable</h2>
          <p>We could not load your recorded asset balances.</p>
          <a className="op-button mt-4" href={reloadPath}>
            Reload portfolio
          </a>
        </section>
      ) : selectedAsset ? (
        <section className="op-panel" aria-labelledby="network-balances">
          <h2 id="network-balances">Balances by network</h2>
          {selected.length ? (
            selected.map((balance) => (
              <article className="mt-5" key={balance.network}>
                <h3 className="font-medium">{balance.network ?? 'Network unavailable'}</h3>
                <dl className="op-row-list mt-2">
                  {(
                    [
                      ['Total', balance.total_atomic],
                      ['Available', balance.available_atomic],
                      ['Pending', balance.pending_atomic],
                      ['Reserved', balance.reserved_atomic],
                      ['Restricted', balance.restricted_atomic],
                    ] as const
                  ).map(([label, amount]) => (
                    <div className="op-data-row" key={label}>
                      <dt>{label}</dt>
                      <dd className="min-w-0 break-all">
                        <BalanceAmount balance={balance} amount={amount} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))
          ) : (
            <p>
              {unclassified.some(({ asset }) => asset === selectedAsset)
                ? 'A recorded balance for this asset could not be classified in this view.'
                : 'There is no recorded balance for this asset in your account.'}
            </p>
          )}
        </section>
      ) : (
        <section className="op-panel" aria-labelledby="portfolio-balances">
          <h2 id="portfolio-balances">Recorded balances</h2>
          {unclassified.length > 0 && (
            <p className="mt-2 text-sm text-text-secondary">
              Some balances could not be classified as digital assets here.{' '}
              <Link className="op-inline-link" href="/dashboard/capital-account">
                View Capital balances
              </Link>
              .
            </p>
          )}
          {positions.length ? (
            <>
              <div className="mt-4 max-w-sm">
                <Label htmlFor="portfolio-search">Search your assets</Label>
                <Input
                  type="search"
                  id="portfolio-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="mt-2"
                />
              </div>
              {matching.length ? (
                <ul className="op-row-list mt-4">
                  {matching.map((balance) => (
                    <li key={`${balance.asset}:${balance.network}`}>
                      <Link
                        className="op-data-row min-h-11 w-full"
                        href={{ pathname: portfolioPath, query: { asset: balance.asset } }}
                      >
                        <span>
                          <strong>
                            {balance.digital_asset?.name} ({balance.asset})
                          </strong>
                          <small>{balance.network}</small>
                        </span>
                        <span className="min-w-0 break-all">
                          <BalanceAmount balance={balance} amount={balance.total_atomic} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p role="status" className="mt-4">
                  No recorded assets match your search.
                </p>
              )}
            </>
          ) : (
            <p className="mt-2">
              {summary.state === 'NOT_INITIALIZED' || summary.state === 'EMPTY'
                ? 'No digital asset balances have been recorded yet.'
                : unclassified.length
                  ? 'No classified digital asset balances are available.'
                  : 'Your ledger has no recorded digital asset balances.'}
            </p>
          )}
        </section>
      )}
      <section className="op-panel" aria-labelledby="portfolio-market">
        <h2 id="portfolio-market">Market value and performance</h2>
        <p className="mt-2 text-sm text-text-secondary">
          Market prices, allocation by value and historical performance are currently unavailable.
        </p>
      </section>
      <nav className="flex flex-wrap gap-3" aria-label="Portfolio records">
        <Link className="op-button" href="/dashboard/activity">
          Activity
        </Link>
        <Link className="op-button" href="/dashboard/documents">
          Documents
        </Link>
        <Link className="op-button" href="/dashboard/allocation">
          Allocation planning
        </Link>
        <Link className="op-button" href="/dashboard/invest">
          Investments
        </Link>
      </nav>
    </div>
  );
}
