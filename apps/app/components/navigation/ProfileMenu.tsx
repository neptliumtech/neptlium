import { LifeBuoy, Palette, Settings, ShieldCheck } from 'lucide-react';
import { AccountMenu, type AccountMenuLink } from '@neptlium/ui';
import { AccountSignOut } from '@/components/settings/AccountSignOut';

interface ProfileMenuProps {
  readonly name: string;
  readonly email: string;
  readonly verified: boolean;
}

const accountLinks: readonly AccountMenuLink[] = [
  { label: 'Settings', href: '/dashboard/settings', icon: <Settings className="size-4" /> },
  { label: 'Security', href: '/dashboard/settings/security', icon: <ShieldCheck className="size-4" /> },
  { label: 'Appearance', href: '/dashboard/settings/appearance', icon: <Palette className="size-4" /> },
  { label: 'Help & Support', href: '/dashboard/support', icon: <LifeBuoy className="size-4" /> },
];

/** Account menu: identity, account destinations and sign out. Verification outcome is shown only in Settings. */
export function ProfileMenu({ name, email }: ProfileMenuProps) {
  return (
    <AccountMenu
      name={name}
      email={email}
      context="Neptlium Wealth"
      triggerLabel="Account and settings"
      links={accountLinks}
      footer={
        <AccountSignOut className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-[14px] text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-60" />
      }
    />
  );
}
