import Link from 'next/link';
import {
  Bell,
  ChevronRight,
  CircleUser,
  CreditCard,
  FileLock2,
  IdCard,
  LifeBuoy,
  MapPin,
  Palette,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@neptlium/ui';
import { AccountSignOut } from '@/components/settings/AccountSignOut';
import { SettingsAvatar } from '@/components/settings/SettingsAvatar';
import { settingsSections, type SettingsHref } from '@/components/settings/SettingsShell';
import { getAccountContext, type AccountContext } from '@/lib/api/client';
import { identityVerificationSummary } from '@/lib/account/identity-verification';
import { getSessionDetails } from '@/lib/account/session-details';
import { loadAccountStatus } from '@/lib/account/status';
import { requireUser } from '@/lib/auth';

const destinationDetail: Record<SettingsHref, { readonly icon: LucideIcon; readonly description: string }> = {
  '/dashboard/settings/profile': { icon: UserRound, description: 'Your name and display name' },
  '/dashboard/settings/account': { icon: CircleUser, description: 'Sign-in email, setup and account standing' },
  '/dashboard/settings/security': { icon: ShieldCheck, description: 'Password, sessions and security activity' },
  '/dashboard/settings/verification': { icon: IdCard, description: 'Identity verification status' },
  '/dashboard/settings/appearance': { icon: Palette, description: 'Dark, Light or System on this device' },
  '/dashboard/settings/notifications': { icon: Bell, description: 'How Neptlium contacts you' },
  '/dashboard/settings/payment-methods': { icon: CreditCard, description: 'Saved payment methods' },
  '/dashboard/settings/addresses': { icon: MapPin, description: 'Saved addresses' },
  '/dashboard/settings/privacy': { icon: FileLock2, description: 'Policies, device storage and data requests' },
  '/dashboard/settings/support': { icon: LifeBuoy, description: 'Help topics and contacting support' },
};

const onboardingLabel = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Complete',
} as const;

export default async function SettingsPage() {
  const user = await requireUser();
  const [account, session, status] = await Promise.all([
    getAccountContext().catch((): AccountContext | null => null),
    getSessionDetails(),
    loadAccountStatus(),
  ]);
  const email = session?.email ?? account?.email ?? user.email ?? null;
  const name = account ? (account.fullName ?? account.displayName ?? null) : null;
  const verification = identityVerificationSummary(status?.identity_verification ?? null);
  const hints: Partial<Record<SettingsHref, string>> = {
    '/dashboard/settings/verification': verification,
    '/dashboard/settings/notifications': 'Not configurable yet',
    '/dashboard/settings/payment-methods': 'Not available yet',
    '/dashboard/settings/addresses': 'Not available yet',
  };

  return (
    <div className="wx-settings">
      <header className="wx-settings-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your personal Neptlium Wealth account.</p>
        </div>
      </header>

      <section className="op-panel wx-panel wx-settings-summary" aria-labelledby="settings-identity-heading">
        <div className="wx-settings-identity">
          <SettingsAvatar name={name ?? ''} email={email ?? ''} />
          <div>
            <h2 id="settings-identity-heading">
              {name ?? (account ? 'Name not added' : 'Name unavailable')}
            </h2>
            <p>{email ?? 'Email unavailable'}</p>
            <small>Personal Wealth account</small>
          </div>
          <Link className="op-button" href="/dashboard/settings/profile">
            Edit profile
          </Link>
        </div>
        <dl className="wx-settings-facts">
          <div>
            <dt>Email confirmation</dt>
            <dd>
              {session
                ? session.emailConfirmedAt
                  ? 'Confirmed'
                  : 'Not confirmed'
                : 'Not available'}
            </dd>
          </div>
          <div>
            <dt>Identity verification</dt>
            <dd>{verification}</dd>
          </div>
          <div>
            <dt>Profile setup</dt>
            <dd>{status ? onboardingLabel[status.onboarding.state] : 'Not available'}</dd>
          </div>
        </dl>
      </section>

      <div className="wx-settings-sections">
        {settingsSections.map((section, index) => (
          <section
            key={section.title}
            className="op-panel wx-panel wx-settings-panel"
            aria-labelledby={`settings-section-${index}`}
          >
            <div className="op-section-heading">
              <div>
                <h2 id={`settings-section-${index}`}>{section.title}</h2>
              </div>
            </div>
            <nav aria-labelledby={`settings-section-${index}`} className="wx-settings-links">
              {section.destinations.map(([label, href]) => {
                const { icon: Icon, description } = destinationDetail[href];
                const hint = hints[href];
                return (
                  <Link key={href} href={href}>
                    <Icon size={18} aria-hidden="true" />
                    <span>
                      <strong>{label}</strong>
                      <small>{description}</small>
                    </span>
                    <span className="wx-settings-trail">
                      {hint ? <Badge tone="neutral">{hint}</Badge> : null}
                      <ChevronRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </nav>
          </section>
        ))}
      </div>

      <section className="op-panel wx-panel wx-settings-panel" aria-labelledby="settings-session-heading">
        <div className="op-section-heading">
          <div>
            <h2 id="settings-session-heading">Sign out</h2>
            <p>
              Sign out of Neptlium on this device. To sign out other devices, use{' '}
              <Link href="/dashboard/settings/security">Security</Link>.
            </p>
          </div>
        </div>
        <div className="wx-settings-signout">
          <AccountSignOut />
        </div>
      </section>
    </div>
  );
}
