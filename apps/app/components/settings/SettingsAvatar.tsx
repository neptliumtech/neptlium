'use client';

import { accountInitials } from '@neptlium/ui';

/** Same initials as the header AccountMenu. `accountInitials` lives in a client module. */
export function SettingsAvatar({ name, email }: { readonly name: string; readonly email: string }) {
  return (
    <span className="wx-settings-avatar" aria-hidden="true">
      {accountInitials(name, email)}
    </span>
  );
}
