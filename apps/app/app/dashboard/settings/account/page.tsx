import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';
import { getSessionDetails } from '@/lib/account/session-details';
import { loadAccountStatus } from '@/lib/account/status';
import { requireUser } from '@/lib/auth';

const onboardingLabel = {
  NOT_STARTED: 'Not started',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Complete',
} as const;

function date(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' }) : null;
}

export default async function AccountSettingsPage() {
  const user = await requireUser();
  const [session, status] = await Promise.all([getSessionDetails(), loadAccountStatus()]);
  const onboarding = status?.onboarding.state ?? null;

  return (
    <SettingsShell title="Account" description="Your sign-in details, setup progress and account standing.">
      {status?.standing === 'RESTRICTED' ? (
        <section className="op-panel wx-panel wx-settings-panel" role="status">
          <div className="op-empty-row">
            <strong>Your account is restricted</strong>
            <span>
              Some features are unavailable.{' '}
              <Link href="/dashboard/settings/support">Contact support</Link> for help.
            </span>
          </div>
        </section>
      ) : null}
      <SettingsPanel id="account-info-heading" title="Account information">
        <dl className="wx-settings-facts">
          <div>
            <dt>Sign-in email</dt>
            <dd>{session?.email ?? user.email ?? 'Not available'}</dd>
          </div>
          <div>
            <dt>Email confirmation</dt>
            <dd>
              {session
                ? session.emailConfirmedAt
                  ? `Confirmed ${date(session.emailConfirmedAt)}`
                  : 'Not confirmed'
                : 'Not available'}
            </dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>{date(session?.createdAt) ?? 'Not available'}</dd>
          </div>
          <div>
            <dt>Profile setup</dt>
            <dd>{onboarding ? onboardingLabel[onboarding] : 'Not available'}</dd>
          </div>
        </dl>
        {onboarding && onboarding !== 'COMPLETED' ? (
          <Link className="op-inline-link" href="/onboarding">
            {onboarding === 'IN_PROGRESS' ? 'Continue setup' : 'Set up profile'}{' '}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : null}
        <p className="wx-settings-note">
          Changing your sign-in email isn’t available in settings yet.
        </p>
      </SettingsPanel>
      <SettingsPanel
        id="account-organization-heading"
        title="Organization workspace"
        description="Your personal Wealth account stays separate from any organization."
      >
        <p className="wx-settings-note">
          Neptlium Treasury creates or joins an organization with its own ownership, permissions and
          financial context.
        </p>
        <Link className="op-inline-link" href="/dashboard/treasury-upgrade">
          Explore Treasury <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </SettingsPanel>
      <SettingsPanel
        id="account-data-heading"
        title="Your data and closing your account"
        description="Policies, device storage and how to request a copy, correction or deletion of your data."
      >
        <Link className="op-inline-link" href="/dashboard/settings/privacy">
          Privacy <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </SettingsPanel>
    </SettingsShell>
  );
}
