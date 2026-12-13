import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@neptlium/ui';
import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';

export default function NotificationSettingsPage() {
  return (
    <SettingsShell title="Notifications" description="How Neptlium contacts you.">
      <SettingsPanel
        id="notification-preferences-heading"
        title="Notification preferences"
        action={<Badge tone="neutral">Not configurable yet</Badge>}
      >
        <div className="op-empty-row">
          <strong>Notification preferences aren’t configurable yet</strong>
          <span>
            No preference is saved here, so there is nothing to turn on or off. Emails you ask for,
            like password resets and email confirmations, are always sent.
          </span>
        </div>
      </SettingsPanel>
      <SettingsPanel
        id="notification-inbox-heading"
        title="Your notifications"
        description="Messages Neptlium has sent to your account."
      >
        <Link className="op-inline-link" href="/dashboard/notifications">
          View notifications <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </SettingsPanel>
    </SettingsShell>
  );
}
