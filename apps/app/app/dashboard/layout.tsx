import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppShell, Sidebar } from '@neptlium/ui';
import {
  dashboardMobilePrimaryNavItems,
  dashboardNavItems,
  dashboardSecondaryNavItems,
} from '@/components/navigation/dashboardNav';
import { ProductMobileNavigation } from '@/components/navigation/ProductMobileNavigation';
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
  const displayName =
    profile.fullName ?? profile.displayName ?? profile.email ?? user.email ?? 'Account';
  const profileMenu = (
    <div className="flex items-center gap-2">
      <Link className="op-button" href="/business">
        Switch to Business
      </Link>
      <ProfileMenu
        name={displayName}
        email={profile.email ?? user.email ?? ''}
        verified={isIdentityVerified(status?.identity_verification)}
      />
    </div>
  );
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
        utility={profileMenu}
        mobileNav={<ProductMobileNavigation items={mobilePrimaryItems} profile={profileMenu} />}
      >
        <div id="app-workspace" tabIndex={-1}>
          {children}
        </div>
      </AppShell>
    </ProductBootstrapProvider>
  );
}
