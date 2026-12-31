import Link from 'next/link';
import { Badge, Field, Input, Label } from '@neptlium/ui';
import { ActivityExperience } from '@/components/product/OperatingExperience';
import { ProductStateMessage } from '@/components/product/ProductState';
import { getCapitalActivity } from '@/lib/api/client';
import { requireUser } from '@/lib/auth';
import {
  ACTIVITY_PATH,
  activityHref,
  activityStatusLabel,
  activityStatuses,
  readActivityQuery,
} from './query';

type SearchParams = Parameters<typeof readActivityQuery>[0];
const selectClass =
  'h-11 w-full min-w-0 rounded-md border border-border-default bg-surface-1 px-3 text-sm text-text-primary focus:border-border-focus focus:outline-none focus:shadow-[var(--shadow-focus-ring)]';

export default async function ActivityPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  await requireUser();
  const params = await searchParams;
  if (params.view !== 'history') {
    return (
      <div className="op-stack">
        <nav aria-label="Activity views" className="flex flex-wrap gap-2">
          <Link className="op-button" href={activityHref(readActivityQuery({}), 0)}>
            Search activity
          </Link>
          <Link className="op-button" href="/dashboard/transactions">
            Deposit and transfer records
          </Link>
        </nav>
        <ActivityExperience />
      </div>
    );
  }

  const query = readActivityQuery(params);
  const history = await getCapitalActivity(query).catch(() => null);
  const filtered = Boolean(query.q || query.status || query.asset || query.network);
  const facets = [
    { name: 'asset', label: 'Asset', options: history?.assets ?? [], selected: query.asset },
    {
      name: 'network',
      label: 'Network',
      options: history?.networks ?? [],
      selected: query.network,
    },
  ] as const;

  return (
    <div className="op-stack">
      <header className="op-page-header">
        <div>
          <p className="op-eyebrow">Activity</p>
          <h1>Recorded activity</h1>
          <p>Find wallet records by reference, counterparty, asset, network or status.</p>
        </div>
        <div className="op-header-actions">
          <Link className="op-button" href={ACTIVITY_PATH}>
            Back to activity overview
          </Link>
          <Link className="op-button" href="/dashboard/transactions">
            Deposit and transfer records
          </Link>
        </div>
      </header>
      <section className="op-panel" aria-labelledby="recorded-activity">
        <div className="op-section-heading">
          <div>
            <h2 id="recorded-activity">Activity history</h2>
          </div>
        </div>
        <form
          action={ACTIVITY_PATH}
          method="get"
          key={activityHref(query, 0)}
          className="grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="view" value="history" />
          <Field>
            <Label htmlFor="activity-search">Search reference or counterparty</Label>
            <Input
              id="activity-search"
              name="q"
              type="search"
              maxLength={80}
              defaultValue={query.q}
              className="min-w-0"
            />
          </Field>
          <Field>
            <Label htmlFor="activity-status">Status</Label>
            <select
              id="activity-status"
              name="status"
              defaultValue={query.status}
              className={selectClass}
            >
              <option value="">All statuses</option>
              {Object.entries(activityStatuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          {facets.map(({ name, label, options, selected }) => (
            <Field key={name}>
              <Label htmlFor={`activity-${name}`}>{label}</Label>
              <select
                id={`activity-${name}`}
                name={name}
                defaultValue={selected}
                className={selectClass}
              >
                <option value="">All</option>
                {selected && !options.includes(selected) ? (
                  <option value={selected}>{selected}</option>
                ) : null}
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button type="submit" className="op-button">
              Apply filters
            </button>
            {filtered ? (
              <Link className="op-button" href={activityHref(readActivityQuery({}), 0)}>
                Clear filters
              </Link>
            ) : null}
          </div>
        </form>

        {!history ? (
          <ProductStateMessage state="UNAVAILABLE" title="Activity unavailable">
            We could not load these records.{' '}
            <a className="underline" href={activityHref(query, query.offset)}>
              Try again
            </a>
            .
          </ProductStateMessage>
        ) : history.data.length === 0 ? (
          <ProductStateMessage
            state="NO_ACTIVITY"
            title={
              query.offset
                ? 'No records on this page'
                : filtered
                  ? 'No matching activity'
                  : 'No recorded activity yet'
            }
          >
            {query.offset ? (
              <Link className="underline" href={activityHref(query, 0)}>
                Return to the first page
              </Link>
            ) : filtered ? (
              'Change the filters and try again.'
            ) : (
              'Check deposit and transfer records for operations that are still in progress.'
            )}
          </ProductStateMessage>
        ) : (
          <>
            <p className="text-sm text-text-secondary">
              Showing {query.offset + 1}–{query.offset + history.data.length} of {history.total}
            </p>
            <ul className="op-activity-list">
              {history.data.map((item) => (
                <li className="op-activity-row" key={item.id}>
                  <span className="op-activity-mark" aria-hidden="true" />
                  <div className="op-activity-copy min-w-0 [overflow-wrap:anywhere]">
                    <strong>{item.type.replaceAll('_', ' ')}</strong>
                    <span>{[item.asset, item.network].filter(Boolean).join(' · ')}</span>
                    {item.reference ? <span>Reference {item.reference}</span> : null}
                    {item.counterparty ? <span>Counterparty {item.counterparty}</span> : null}
                  </div>
                  <div className="op-activity-amount min-w-0 flex-wrap [overflow-wrap:anywhere]">
                    <strong>
                      {item.amount ? `${item.amount} ${item.asset}` : 'Amount unavailable'}
                    </strong>
                    <Badge>{activityStatusLabel(item.status)}</Badge>
                  </div>
                  <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          </>
        )}
        {history && (query.offset > 0 || history.next_offset !== null) ? (
          <nav aria-label="Activity pagination" className="flex flex-wrap gap-2">
            {query.offset > 0 ? (
              <Link
                className="op-button"
                href={activityHref(query, Math.max(0, query.offset - query.limit))}
              >
                Previous page
              </Link>
            ) : null}
            {history.next_offset !== null && history.next_offset > query.offset ? (
              <Link className="op-button" href={activityHref(query, history.next_offset)}>
                Next page
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </div>
  );
}
