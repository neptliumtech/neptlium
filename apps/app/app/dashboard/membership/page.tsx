import Link from 'next/link';
import { membershipCatalog, membershipPriceLabel } from '@neptlium/config/membership-catalog';
import { SettingsShell } from '@/components/settings/SettingsShell';
import { requireUser } from '@/lib/auth';

const membershipPath = '/dashboard/membership';

export default async function MembershipPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ plan?: string | string[] }>;
}) {
  await requireUser();
  const { plan } = await searchParams;
  const selection = membershipCatalog.plans.find(({ id }) => id === plan);
  return (
    <SettingsShell title="Membership" description="Compare proposed Neptlium memberships.">
      {selection ? (
        <section className="op-panel" aria-labelledby="plan-review">
          <h2 id="plan-review">{selection.name} membership</h2>
          <p className="mt-2 font-medium">
            {membershipPriceLabel(selection.monthlyPriceMinor, selection.annualPriceMinor)}
          </p>
          <p className="mt-2 text-sm text-text-secondary">{selection.description}</p>
          <p className="mt-2 text-sm text-text-secondary">
            Enrollment and billing are currently unavailable. Benefits are proposed, not available
            now. Final eligibility and benefits will be published with the applicable terms.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link className="op-button" href={membershipPath}>
              Compare plans
            </Link>
            {selection.id === 'institutional' && (
              <Link className="op-button" href="/dashboard/settings/support">
                Contact support
              </Link>
            )}
          </div>
        </section>
      ) : (
        <>
          <section className="op-panel" aria-labelledby="current-membership">
            <h2 id="current-membership">Current membership</h2>
            <p className="mt-2 text-sm text-text-secondary">
              We could not confirm a membership for this account.
            </p>
            <Link className="op-inline-link mt-2" href="/dashboard/settings/support">
              Membership support
            </Link>
          </section>
          <section className="op-panel" aria-labelledby="proposed-plans">
            <h2 id="proposed-plans">Proposed plans</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Proposed prices are in USD. Enrollment is currently unavailable.
            </p>
            {plan !== undefined && (
              <p role="status" className="mt-2">
                Choose a plan from the list.
              </p>
            )}
            <ul className="op-row-list mt-4">
              {membershipCatalog.plans.map((tier) => (
                <li key={tier.id}>
                  <Link
                    className="op-data-row min-h-11 w-full"
                    href={{ pathname: membershipPath, query: { plan: tier.id } }}
                    aria-label={`Review ${tier.name}, ${membershipPriceLabel(tier.monthlyPriceMinor, tier.annualPriceMinor)}`}
                  >
                    <strong>{tier.name}</strong>
                    <span>
                      {membershipPriceLabel(tier.monthlyPriceMinor, tier.annualPriceMinor)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="op-panel" aria-labelledby="membership-billing">
            <h2 id="membership-billing">Billing</h2>
            <p className="mt-2 text-sm text-text-secondary">
              Billing history and plan changes are currently unavailable here.
            </p>
          </section>
        </>
      )}
    </SettingsShell>
  );
}
