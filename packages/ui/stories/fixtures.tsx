/**
 * Story fixtures mirroring the Wealth navigation composed in apps/app. Destinations are route
 * labels only; they do not imply that any capability behind a route is live.
 */
import {
  Bell,
  Briefcase,
  Gauge,
  LayoutDashboard,
  LifeBuoy,
  List,
  Palette,
  PieChart,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { AccountMenuLink, CommandPaletteItem, NavItem } from '../src';

export const primaryNavItems: readonly NavItem[] = [
  {
    label: 'Overview',
    href: '/dashboard',
    group: 'Wealth',
    icon: <LayoutDashboard className="size-4" />,
  },
  {
    label: 'Portfolio',
    href: '/dashboard/portfolio',
    group: 'Wealth',
    icon: <Briefcase className="size-4" />,
  },
  {
    label: 'Invest',
    href: '/dashboard/invest',
    group: 'Wealth',
    icon: <Search className="size-4" />,
  },
  {
    label: 'Capital',
    href: '/dashboard/capital',
    group: 'Wealth',
    icon: <Gauge className="size-4" />,
  },
  {
    label: 'Activity',
    href: '/dashboard/activity',
    group: 'Wealth',
    icon: <List className="size-4" />,
  },
];

export const secondaryNavItems: readonly NavItem[] = [
  {
    label: 'Help & Support',
    href: '/dashboard/support',
    group: 'Account',
    icon: <LifeBuoy className="size-4" />,
  },
  {
    label: 'Settings',
    href: '/dashboard/settings',
    group: 'Account',
    icon: <Settings className="size-4" />,
  },
];

export const mobilePrimaryNavItems: readonly NavItem[] = primaryNavItems.map(
  ({ group: _group, ...item }) => item,
);

export const commandItems: readonly CommandPaletteItem[] = [
  ...primaryNavItems,
  {
    label: 'Allocation',
    href: '/dashboard/allocation',
    group: 'Portfolio',
    icon: <PieChart className="size-4" />,
  },
  {
    label: 'Notifications',
    href: '/dashboard/notifications',
    group: 'Account',
    icon: <Bell className="size-4" />,
  },
  ...secondaryNavItems,
  {
    label: 'Security',
    href: '/dashboard/settings/security',
    group: 'Settings',
    icon: <ShieldCheck className="size-4" />,
  },
  {
    label: 'Appearance',
    href: '/dashboard/settings/appearance',
    group: 'Settings',
    icon: <Palette className="size-4" />,
    keywords: ['theme', 'dark', 'light'],
  },
];

export const accountLinks: readonly AccountMenuLink[] = [
  { label: 'Settings', href: '/dashboard/settings', icon: <Settings className="size-4" /> },
  {
    label: 'Security',
    href: '/dashboard/settings/security',
    icon: <ShieldCheck className="size-4" />,
  },
  {
    label: 'Appearance',
    href: '/dashboard/settings/appearance',
    icon: <Palette className="size-4" />,
  },
  { label: 'Help & Support', href: '/dashboard/support', icon: <LifeBuoy className="size-4" /> },
];

export const sampleAccount = {
  name: 'Avery Example',
  email: 'avery@example.com',
  context: 'Neptlium Wealth',
} as const;
