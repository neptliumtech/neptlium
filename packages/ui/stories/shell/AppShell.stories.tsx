import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell } from 'lucide-react';
import { shellModes } from '../../.storybook/modes';
import {
  AccountMenu,
  AppShell,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CommandPalette,
  EmptyState,
  FinancialStatus,
  MobileNavigation,
  Money,
  Sidebar,
  StatCard,
} from '../../src';
import {
  accountLinks,
  commandItems,
  mobilePrimaryNavItems,
  primaryNavItems,
  sampleAccount,
  secondaryNavItems,
} from '../fixtures';

function NotificationsButton() {
  return (
    <button
      type="button"
      aria-label="Notifications"
      className="flex size-11 items-center justify-center rounded-md text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <Bell className="size-4" aria-hidden="true" />
    </button>
  );
}

function WealthShell({ title = 'Overview' }: { readonly title?: string }) {
  const search = <CommandPalette items={commandItems} />;
  const account = (
    <AccountMenu {...sampleAccount} links={accountLinks} triggerLabel="Account and settings" />
  );
  return (
    <AppShell
      className="nxs-capital"
      brandDescriptor="Personal investing"
      brandTone="teal"
      sidebar={<Sidebar items={primaryNavItems} />}
      sidebarFooter={<Sidebar items={secondaryNavItems} />}
      header={<p className="truncate text-[15px] font-semibold">{title}</p>}
      utility={
        <>
          {search}
          <NotificationsButton />
          {account}
        </>
      }
      mobileNav={
        <MobileNavigation
          primaryItems={mobilePrimaryNavItems}
          secondaryItems={secondaryNavItems}
          profile={
            <>
              {search}
              {account}
            </>
          }
        />
      }
    >
      <div className="space-y-5">
        <div>
          <h1 className="text-[1.75rem] font-medium tracking-tight">{title}</h1>
          <p className="mt-1 text-body-sm text-text-muted">
            Story fixture. No figures below are customer data.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Recorded capital" value="Unavailable" delta="Not yet reconciled" />
          <StatCard label="Pending deposits" value="Pending" delta="Awaiting provider evidence" />
          <StatCard label="Positions" value="Not available" delta="Unknown is not zero" />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Capital</CardTitle>
            <CardDescription>Canonical balance appears only after ledger posting.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Money value={null} state="unavailable" className="text-xl font-medium" />
            <FinancialStatus state="unknown" />
          </CardContent>
        </Card>
        <Card>
          <EmptyState
            title="No activity recorded"
            description="Activity appears here once it is recorded by Neptlium."
          />
        </Card>
      </div>
    </AppShell>
  );
}

const meta = {
  title: 'Shell/AppShell',
  component: AppShell,
  render: () => <WealthShell />,
  parameters: { layout: 'fullscreen', pathname: '/dashboard', chromatic: { modes: shellModes } },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

const placeholderArgs = { children: null };

export const Desktop: Story = {
  args: placeholderArgs,
  globals: { viewport: { value: 'desktop1440', isRotated: false } },
};

export const Mobile: Story = {
  args: placeholderArgs,
  globals: { viewport: { value: 'mobile390', isRotated: false } },
};

export const PortfolioRoute: Story = {
  args: placeholderArgs,
  render: () => <WealthShell title="Portfolio" />,
  parameters: { pathname: '/dashboard/portfolio' },
  globals: { viewport: { value: 'desktop1440', isRotated: false } },
};
