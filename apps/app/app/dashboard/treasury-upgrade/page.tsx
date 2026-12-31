import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { apiRequest } from '@/lib/api/client';
import { BusinessSetupForm } from './BusinessSetupForm';
import { businessFields, businessSetupPath, type BusinessDraft } from './fields';

export default async function BusinessSetupPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ review?: string | string[] }>;
}) {
  await requireUser();
  const [{ review }, draft] = await Promise.all([
    searchParams,
    apiRequest<BusinessDraft>('/v1/account/business-setup').catch(() => null),
  ]);
  const canReview =
    draft && businessFields.every(({ key }) => key === 'postalCode' || draft.data[key]);
  return (
    <div className="op-stack">
      <header className="op-page-header">
        <div>
          <h1>Business setup</h1>
          <p>Prepare and save your business details for a separate Business account.</p>
        </div>
        <Link className="op-button" href="/dashboard/settings">
          Settings
        </Link>
      </header>
      {!draft ? (
        <section className="op-panel">
          <h2>Business setup unavailable</h2>
          <p>We could not load your saved progress.</p>
          <a className="op-button mt-4" href={businessSetupPath}>
            Try again
          </a>
        </section>
      ) : review === '1' && canReview ? (
        <section className="op-panel" aria-labelledby="business-review">
          <h2 id="business-review">Review business details</h2>
          <dl className="op-row-list mt-4">
            {businessFields.map(({ key, label }) => (
              <div className="op-data-row" key={key}>
                <dt>{label}</dt>
                <dd className="min-w-0 break-words">{draft.data[key] || '—'}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-text-secondary">
            Your draft is saved. Document collection and submission for verification are currently
            unavailable.
          </p>
          <Link className="op-button mt-4" href={businessSetupPath}>
            Edit details
          </Link>
        </section>
      ) : (
        <BusinessSetupForm draft={draft} />
      )}
      <a className="op-inline-link" href="https://treasury.neptlium.com/">
        Open Neptlium Treasury
      </a>
    </div>
  );
}
