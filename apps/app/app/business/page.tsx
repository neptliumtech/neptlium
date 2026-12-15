import Link from 'next/link';
import { Building2, CircleUserRound } from 'lucide-react';
import { AppShell, Sidebar } from '@neptlium/ui';
import { ProductMobileNavigation } from '@/components/navigation/ProductMobileNavigation';
import { ApiClientError, apiRequest } from '@/lib/api/client';
import { requireUser } from '@/lib/auth';

type BusinessAccount = {
  readonly id: string;
  readonly name: string;
  readonly role: string;
};

const navigation = [
  { label: 'Business', href: '/business', icon: <Building2 size={18} /> },
  { label: 'Personal', href: '/dashboard', icon: <CircleUserRound size={18} /> },
];

export default async function BusinessPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ organization?: string | string[] }>;
}) {
  await requireUser();
  const { organization } = await searchParams;
  let accounts: BusinessAccount[] = [];
  let active: BusinessAccount | undefined;
  let failure: string | undefined;

  if (Array.isArray(organization) || organization === '') {
    failure = 'Select one business account.';
  } else {
    try {
      if (organization) {
        const query = new URLSearchParams({ organization });
        const response = await apiRequest<{ account: BusinessAccount }>(
          `/v1/account/businesses?${query}`,
        );
        active = response.account;
      } else {
        const response = await apiRequest<{ accounts: BusinessAccount[] }>(
          '/v1/account/businesses',
        );
        accounts = response.accounts;
      }
    } catch (error) {
      failure =
        error instanceof ApiClientError && [404, 422].includes(error.status)
          ? 'This business account is unavailable.'
          : 'We could not load your business accounts. Try again.';
    }
  }

  const switcher = (
    <Link className="op-button" href="/dashboard">
      Switch to Personal
    </Link>
  );
  return (
    <AppShell
      className="nxs-capital"
      brandDescriptor="Business"
      brandTone="teal"
      sidebar={<Sidebar items={navigation} />}
      header={<span className="text-sm font-medium text-text-primary">Business</span>}
      utility={switcher}
      mobileNav={<ProductMobileNavigation items={navigation} profile={switcher} />}
    >
      <div className="op-stack">
        <header className="op-page-header">
          <div>
            <h1 className="break-words">{active?.name ?? 'Business accounts'}</h1>
            <p>
              {active ? 'Business workspace' : 'Choose a business account to open its workspace.'}
            </p>
          </div>
          {active && (
            <Link className="op-button" href="/business">
              Switch business account
            </Link>
          )}
        </header>
        {failure ? (
          <section className="op-panel">
            <p>{failure}</p>
            <Link className="op-button mt-4" href="/business">
              Reload business accounts
            </Link>
          </section>
        ) : active ? (
          <section className="op-panel" aria-labelledby="business-access">
            <h2 id="business-access">Your access</h2>
            <p className="capitalize">{active.role}</p>
            <p className="mt-4">Business balances and activity are currently unavailable here.</p>
          </section>
        ) : accounts.length ? (
          <ul className="op-panel op-row-list" aria-label="Your business accounts">
            {accounts.map((account) => (
              <li key={account.id}>
                <Link
                  className="op-data-row min-h-11 w-full"
                  prefetch={false}
                  href={{ pathname: '/business', query: { organization: account.id } }}
                >
                  <strong className="min-w-0 break-words">{account.name}</strong>
                  <span className="capitalize">{account.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <section className="op-panel">
            <h2>No business accounts to switch to</h2>
            <p>Open Business setup to prepare a separate workspace.</p>
            <Link className="op-button mt-4" href="/dashboard/treasury-upgrade">
              Business setup
            </Link>
          </section>
        )}
      </div>
    </AppShell>
  );
}
