import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppShell, CommandPalette, Sidebar } from '@neptlium/ui';
import { dashboardCommandItems } from '@/components/navigation/dashboardCommandItems';
import {
  dashboardMobilePrimaryNavItems,
  dashboardNavItems,
  dashboardSecondaryNavItems,
} from '@/components/navigation/dashboardNav';
import { ProductMobileNavigation } from '@/components/navigation/ProductMobileNavigation';
import { NotificationsLink } from '@/components/navigation/NotificationsLink';
import { ProfileMenu } from '@/components/navigation/ProfileMenu';
import { WorkspaceTitle } from '@/components/navigation/WorkspaceTitle';
import { ProductBootstrapProvider } from '@/components/product/ProductBootstrapProvider';
import { filterNavByRole } from '@/components/security/filterNavByRole';
import { resolveRole } from '@/components/security/resolveRole';
import { requireProvisionedUser } from '@/lib/auth';
import { isIdentityVerified } from '@/lib/account/identity-verification';
import { loadAccountStatus } from '@/lib/account/status';
import { getAuthenticatedProductBootstrap } from '@/lib/product/bootstrap';

export default async function DashboardLayout({ children }: { readonly children: ReactNode }) {
  const { user, profile } = await requireProvisionedUser();
  const [role, status] = await Promise.all([resolveRole(user.id), loadAccountStatus()]);
  const navItems = filterNavByRole(dashboardNavItems, role);
  const secondaryItems = filterNavByRole(dashboardSecondaryNavItems, role);
  const mobilePrimaryItems = filterNavByRole(dashboardMobilePrimaryNavItems, role);
  const commandItems = filterNavByRole(dashboardCommandItems, role);
  const displayName =
    profile.fullName ?? profile.displayName ?? profile.email ?? user.email ?? 'Account';
  const profileMenu = (
    <ProfileMenu
      name={displayName}
      email={profile.email ?? user.email ?? ''}
      verified={isIdentityVerified(status?.identity_verification)}
    />
  );
  const search = <CommandPalette items={commandItems} />;
  const bootstrap = await getAuthenticatedProductBootstrap({
    id: user.id,
    email: profile.email ?? user.email ?? null,
    fullName: profile.fullName ?? null,
    displayName: profile.displayName ?? null,
    complianceStatus: profile.complianceStatus ?? null,
    role,
  });

  return (
    <ProductBootstrapProvider initial={bootstrap}>
      <Link href="#app-workspace" className="app-skip-link">
        Skip to application workspace
      </Link>
      <AppShell
        className="nxs-capital"
        brandDescriptor="Personal investing"
        brandTone="teal"
        sidebar={<Sidebar items={navItems} />}
        sidebarFooter={<Sidebar items={secondaryItems} />}
        header={<WorkspaceTitle />}
        utility={<>{search}<NotificationsLink />{profileMenu}</>}
        mobileNav={<ProductMobileNavigation items={mobilePrimaryItems} profile={<>{search}{profileMenu}</>} />}
      >
        <div id="app-workspace" tabIndex={-1}>
          {children}
        </div>
      </AppShell>
    </ProductBootstrapProvider>
  );
}
