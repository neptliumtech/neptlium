import {
  Gauge,
  LayoutDashboard,
  List,
  Settings,
  Briefcase,
  LifeBuoy,
  Search,
} from 'lucide-react';
import type { Role } from '@neptlium/lib/rbac';
import type { NavItem } from '@neptlium/ui';

export interface RoleAwareNavItem extends NavItem {
  readonly minRole: Role;
}

export const dashboardNavItems: readonly RoleAwareNavItem[] = [
  {
    label: 'Overview',
    href: '/dashboard',
    minRole: 'user',
    group: 'Personal',
    icon: <LayoutDashboard className="size-4" />,
  },
  {
    label: 'Portfolio',
    href: '/dashboard/portfolio',
    minRole: 'user',
    group: 'Personal',
    icon: <Briefcase className="size-4" />,
  },
  {
    label: 'Investments',
    href: '/dashboard/invest',
    minRole: 'user',
    group: 'Personal',
    icon: <Search className="size-4" />,
  },
  {
    label: 'Capital',
    href: '/dashboard/capital',
    minRole: 'user',
    group: 'Personal',
    icon: <Gauge className="size-4" />,
  },
  {
    label: 'Activity',
    href: '/dashboard/activity',
    minRole: 'user',
    group: 'Personal',
    icon: <List className="size-4" />,
  },
];

export const dashboardSecondaryNavItems: readonly RoleAwareNavItem[] = [
  {
    label: 'Help & Support',
    href: '/dashboard/support',
    minRole: 'user',
    group: 'Account',
    icon: <LifeBuoy className="size-4" />,
  },
  {
    label: 'Settings',
    href: '/dashboard/settings',
    minRole: 'user',
    group: 'Account',
    icon: <Settings className="size-4" />,
  },
];

export const dashboardMobilePrimaryNavItems: readonly RoleAwareNavItem[] = [
  {
    label: 'Overview',
    href: '/dashboard',
    minRole: 'user',
    icon: <LayoutDashboard className="size-4" />,
  },
  {
    label: 'Portfolio',
    href: '/dashboard/portfolio',
    minRole: 'user',
    icon: <Briefcase className="size-4" />,
  },
  {
    label: 'Investments',
    href: '/dashboard/invest',
    minRole: 'user',
    icon: <Search className="size-4" />,
  },
  {
    label: 'Capital',
    href: '/dashboard/capital',
    minRole: 'user',
    icon: <Gauge className="size-4" />,
  },
  {
    label: 'Activity',
    href: '/dashboard/activity',
    minRole: 'user',
    icon: <List className="size-4" />,
  },
];
