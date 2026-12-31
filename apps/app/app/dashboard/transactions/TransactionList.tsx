'use client';

import { useState, type ReactNode } from 'react';

interface RecordSummary {
  readonly id: string;
  readonly type: string;
  readonly asset: string;
  readonly network: string;
  readonly state: string;
  readonly details: ReactNode;
}

const batchSize = 10;
export function TransactionList({
  records,
  partial,
}: {
  readonly records: readonly RecordSummary[];
  readonly partial: boolean;
}) {
  // Keep references out of browser history, persistent storage and request logs.
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [state, setState] = useState('');
  const [limit, setLimit] = useState(batchSize);
  const term = query.trim().toLowerCase();
  const matches = records.filter(
    (record) =>
      (!kind || record.type === kind) &&
      (!state || record.state === state) &&
      [record.id, record.asset, record.network].some((value) => value.toLowerCase().includes(term)),
  );
  const shown = matches.slice(0, limit);
  const states = [...new Set(records.map((record) => record.state))].sort();
  if (state && !states.includes(state)) states.push(state);
  const control =
    'mt-1 min-h-11 w-full rounded-md border border-border-default bg-surface-1 px-3 text-sm text-text-primary';
  return (
    <>
      <section aria-label="Filter recent transactions" className="op-panel space-y-3">
        <div className="grid gap-3 lg:grid-cols-3">
          <label className="min-w-0 text-sm">
            Reference, asset or network
            <input
              type="search"
              autoComplete="off"
              spellCheck={false}
              className={control}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(batchSize);
              }}
            />
          </label>
          <label className="min-w-0 text-sm">
            Transaction type
            <select
              className={control}
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setLimit(batchSize);
              }}
            >
              <option value="">All types</option>
              <option value="Deposit">Deposits</option>
              <option value="Transfer">Transfers</option>
            </select>
          </label>
          <label className="min-w-0 text-sm">
            Transaction status
            <select
              className={control}
              value={state}
              onChange={(e) => {
                setState(e.target.value);
                setLimit(batchSize);
              }}
            >
              <option value="">All statuses</option>
              {states.map((value) => (
                <option key={value} value={value}>
                  {value.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <p role="status">
            {matches.length
              ? `Showing ${shown.length} of ${matches.length} matching records.`
              : 'No matches in loaded records.'}{' '}
            {partial ? 'Some history is unavailable.' : ''}
          </p>
          <button
            type="button"
            className="op-button"
            disabled={!query && !state && !kind}
            onClick={() => {
              setQuery('');
              setState('');
              setKind('');
              setLimit(batchSize);
            }}
          >
            Clear filters
          </button>
        </div>
        <p className="text-xs text-text-muted">
          Search covers up to 100 recent deposits and 100 recent transfers.
        </p>
      </section>
      {shown.map((record) => record.details)}
      {shown.length < matches.length && (
        <button type="button" className="op-button" onClick={() => setLimit(limit + batchSize)}>
          Show more transactions
        </button>
      )}
    </>
  );
}
