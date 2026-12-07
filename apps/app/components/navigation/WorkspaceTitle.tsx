'use client';

import { usePathname } from 'next/navigation';

const titles: readonly [string, string][] = [
  ['/dashboard/listings', 'Neptlium Listings'],
  ['/dashboard/invest', 'Invest'],
  ['/dashboard/capital', 'Capital'],
  ['/dashboard/capital-account', 'Capital'],
  ['/dashboard/treasury', 'Treasury'],
  ['/dashboard/companies', 'Companies'],
  ['/dashboard/company-intelligence', 'Companies'],
  ['/dashboard/portfolio', 'Portfolio'],
  ['/dashboard/allocation', 'Allocation'],
  ['/dashboard/allocations', 'Allocation'],
  ['/dashboard/activity', 'Activity'],
  ['/dashboard/transactions', 'Activity'],
  ['/dashboard/documents', 'Documents'],
  ['/dashboard/notifications', 'Notifications'],
  ['/dashboard/settings', 'Settings'],
  ['/dashboard/membership', 'Membership'],
  ['/dashboard/more', 'More'],
  ['/dashboard/support', 'Help & Support'],
  ['/dashboard/deposit', 'Add funds'],
  ['/dashboard/transfer', 'Transfer'],
  ['/dashboard/withdrawals', 'Withdrawals'],
  ['/dashboard', 'Overview'],
];

export function workspaceTitle(pathname: string) {
  return titles.find(([path]) => pathname === path || (path !== '/dashboard' && pathname.startsWith(`${path}/`)))?.[1] ?? 'Neptlium';
}

export function WorkspaceTitle() {
  const title = workspaceTitle(usePathname());
  return (
    <nav aria-label="Breadcrumb" className="workspace-context">
      <ol>
        <li>Wealth</li>
        <li aria-current="page">{title}</li>
      </ol>
    </nav>
  );
}
