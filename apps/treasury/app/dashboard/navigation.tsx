import {
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  ListChecks,
  MoreHorizontal,
  PieChart,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { AccountMenuLink, CommandPaletteItem, NavItem } from '@neptlium/ui';

export type TreasurySection =
  'overview' | 'treasury' | 'investments' | 'allocations' | 'operations' | 'authority' | 'records';

interface TreasuryNavItem extends NavItem {
  readonly key: TreasurySection;
}

/** Institutional navigation. Every entry is an existing Treasury route; visibility grants no authority. */
export const treasuryNavItems: readonly TreasuryNavItem[] = [
  {
    key: 'overview',
    label: 'Overview',
    href: '/dashboard',
    group: 'Institutional',
    icon: <LayoutDashboard className="size-4" />,
  },
  {
    key: 'treasury',
    label: 'Treasury',
    href: '/dashboard/treasury',
    group: 'Institutional',
    icon: <Landmark className="size-4" />,
  },
  {
    key: 'investments',
    label: 'Investments',
    href: '/dashboard/investments',
    group: 'Institutional',
    icon: <TrendingUp className="size-4" />,
  },
  {
    key: 'allocations',
    label: 'Allocations',
    href: '/dashboard/allocations',
    group: 'Institutional',
    icon: <PieChart className="size-4" />,
  },
  {
    key: 'operations',
    label: 'Operations',
    href: '/dashboard/operations',
    group: 'Institutional',
    icon: <ListChecks className="size-4" />,
  },
  {
    key: 'authority',
    label: 'Authority',
    href: '/dashboard/authority',
    group: 'Institutional',
    icon: <ShieldCheck className="size-4" />,
  },
  {
    key: 'records',
    label: 'Records',
    href: '/dashboard/records',
    group: 'Institutional',
    icon: <FileText className="size-4" />,
  },
];

const organizationSetup = {
  label: 'Organization setup',
  href: '/onboarding',
  icon: <Building2 className="size-4" />,
} as const;

/** Header search destinations: Treasury routes only. The palette navigates; it never runs a command. */
export const treasuryCommandItems: readonly CommandPaletteItem[] = [
  ...treasuryNavItems.map(({ label, href, icon }) => ({ label, href, icon, group: 'Treasury' })),
  { ...organizationSetup, group: 'Organization', keywords: ['onboarding', 'members', 'policies'] },
];

export const treasuryAccountLinks: readonly AccountMenuLink[] = [organizationSetup];

/** Mobile keeps four primary destinations plus More, which groups the remaining sections under Records. */
export const treasuryMobileItems: readonly (NavItem & {
  readonly sections: readonly TreasurySection[];
})[] = [
  { ...treasuryNavItems[0]!, sections: ['overview'] },
  { ...treasuryNavItems[1]!, sections: ['treasury'] },
  { ...treasuryNavItems[4]!, sections: ['operations'] },
  { ...treasuryNavItems[5]!, sections: ['authority'] },
  {
    label: 'More',
    href: '/dashboard/records',
    icon: <MoreHorizontal className="size-4" />,
    sections: ['records', 'investments', 'allocations'],
  },
];

export function treasurySection(requested: string | undefined): TreasurySection {
  return treasuryNavItems.find((item) => item.key === requested)?.key ?? 'overview';
}

export function treasuryTitle(section: TreasurySection): string {
  return treasuryNavItems.find((item) => item.key === section)?.label ?? 'Overview';
}
