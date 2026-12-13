import Link from 'next/link';
import { ArrowUpRight, ChevronRight, LifeBuoy, Mail, Activity } from 'lucide-react';
import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';

const SUPPORT_EMAIL = 'support@neptlium.com';

export default function SupportSettingsPage() {
  return (
    <SettingsShell title="Help & Support" description="Find answers or contact the Neptlium team.">
      <SettingsPanel id="support-options-heading" title="Get help">
        <nav aria-labelledby="support-options-heading" className="wx-settings-links">
          <Link href="/dashboard/support">
            <LifeBuoy size={18} aria-hidden="true" />
            <span>
              <strong>Browse help topics</strong>
              <small>Funding, investments, verification, security and activity</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
          <a href={`mailto:${SUPPORT_EMAIL}`}>
            <Mail size={18} aria-hidden="true" />
            <span>
              <strong>Email support</strong>
              <small>{SUPPORT_EMAIL}</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </a>
          <a href="https://neptlium.com/status" target="_blank" rel="noreferrer">
            <Activity size={18} aria-hidden="true" />
            <span>
              <strong>System status</strong>
              <small>Opens neptlium.com in a new tab</small>
            </span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </nav>
      </SettingsPanel>
      <SettingsPanel id="support-safety-heading" title="When you contact us">
        <p className="wx-settings-note">
          Write from the email you sign in with so we can find your account. Don’t send your
          password in an email.
        </p>
      </SettingsPanel>
    </SettingsShell>
  );
}
