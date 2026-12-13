import {
  ArrowDownToLine,
  Bell,
  Building2,
  CircleUser,
  FileLock2,
  FileText,
  Palette,
  PieChart,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { dashboardNavItems, dashboardSecondaryNavItems, type RoleAwareNavItem } from './dashboardNav';

/** Destinations reachable from the header search. Only existing routes; navigation never implies capability. */
export const dashboardCommandItems: readonly RoleAwareNavItem[] = [
  ...dashboardNavItems,
  { label: 'Add funds', href: '/dashboard/deposit', minRole: 'user', group: 'Capital', icon: <ArrowDownToLine className="size-4" /> },
  { label: 'Allocation', href: '/dashboard/allocation', minRole: 'user', group: 'Portfolio', icon: <PieChart className="size-4" /> },
  { label: 'Documents', href: '/dashboard/documents', minRole: 'user', group: 'Portfolio', icon: <FileText className="size-4" /> },
  { label: 'Companies', href: '/dashboard/companies', minRole: 'user', group: 'Invest', icon: <Building2 className="size-4" /> },
  { label: 'Notifications', href: '/dashboard/notifications', minRole: 'user', group: 'Account', icon: <Bell className="size-4" /> },
  ...dashboardSecondaryNavItems,
  { label: 'Profile', href: '/dashboard/settings/profile', minRole: 'user', group: 'Settings', icon: <UserRound className="size-4" /> },
  { label: 'Security', href: '/dashboard/settings/security', minRole: 'user', group: 'Settings', icon: <ShieldCheck className="size-4" /> },
  { label: 'Appearance', href: '/dashboard/settings/appearance', minRole: 'user', group: 'Settings', icon: <Palette className="size-4" />, keywords: ['theme', 'dark', 'light'] },
  { label: 'Notification preferences', href: '/dashboard/settings/notifications', minRole: 'user', group: 'Settings', icon: <Bell className="size-4" /> },
  { label: 'Verification', href: '/dashboard/settings/verification', minRole: 'user', group: 'Settings', icon: <ShieldCheck className="size-4" />, keywords: ['identity'] },
  { label: 'Account', href: '/dashboard/settings/account', minRole: 'user', group: 'Settings', icon: <CircleUser className="size-4" />, keywords: ['email'] },
  { label: 'Privacy', href: '/dashboard/settings/privacy', minRole: 'user', group: 'Settings', icon: <FileLock2 className="size-4" />, keywords: ['data', 'policy'] },
];
