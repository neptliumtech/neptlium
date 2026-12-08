import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';

const policies = [
  ['Privacy Policy', 'https://neptlium.com/privacy'],
  ['Terms of Service', 'https://neptlium.com/terms'],
  ['Cookie Policy', 'https://neptlium.com/cookie-policy'],
] as const;

export default function PrivacySettingsPage() {
  return (
    <SettingsShell title="Privacy" description="Policies, what this app keeps on your device and your data requests.">
      <SettingsPanel id="privacy-policies-heading" title="Policies">
        <nav aria-labelledby="privacy-policies-heading" className="wx-settings-links">
          {policies.map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer">
              <span>
                <strong>{label}</strong>
                <small>Opens neptlium.com in a new tab</small>
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          ))}
        </nav>
      </SettingsPanel>
      <SettingsPanel
        id="privacy-device-heading"
        title="Stored on this device"
        description="What Neptlium Wealth keeps in this browser."
      >
        <dl className="wx-settings-facts">
          <div>
            <dt>Sign-in session</dt>
            <dd>Cookies that keep you signed in until you sign out or the session ends.</dd>
          </div>
          <div>
            <dt>Appearance</dt>
            <dd>
              Your Dark, Light or System choice, saved as <code>neptlium-theme</code>.
            </dd>
          </div>
          <div>
            <dt>Add funds requests</dt>
            <dd>
              A reference to a deposit request you started, kept in that browser tab so a reload
              doesn’t create a duplicate request.
            </dd>
          </div>
        </dl>
      </SettingsPanel>
      <SettingsPanel id="privacy-requests-heading" title="Your data">
        <div className="op-empty-row">
          <strong>Data export and account closure aren’t available in settings</strong>
          <span>
            To ask about the personal data we hold, or to request its correction or deletion,
            contact support.
          </span>
        </div>
        <Link className="op-inline-link" href="/dashboard/settings/support">
          Contact support <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </SettingsPanel>
    </SettingsShell>
  );
}
