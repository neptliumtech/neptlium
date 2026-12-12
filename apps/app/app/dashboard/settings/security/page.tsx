import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';
import { ChangePasswordForm } from '@/components/settings/ChangePasswordForm';
import { SecurityActivity } from '@/components/settings/SecurityActivity';
import { SessionControls } from '@/components/settings/SessionControls';
import { getSessionDetails } from '@/lib/account/session-details';
import { requireUser } from '@/lib/auth';
import { MfaEnrollment } from '../MfaEnrollment';

export default async function SecuritySettingsPage() {
  await requireUser();
  const session = await getSessionDetails();
  return (
    <SettingsShell
      title="Security"
      description="Your password, where you’re signed in and recent security activity."
    >
      <SettingsPanel
        id="password-heading"
        title="Password"
        description="Enter your current password to choose a new one."
      >
        <ChangePasswordForm />
      </SettingsPanel>
      <SettingsPanel
        id="sessions-heading"
        title="Where you’re signed in"
        description="A list of your individual devices isn’t available yet. You can still sign out other devices."
      >
        <SessionControls lastSignInAt={session?.lastSignInAt ?? null} />
      </SettingsPanel>
      <MfaEnrollment />
      <SettingsPanel
        id="security-activity-heading"
        title="Recent security activity"
        description="Security events Neptlium has recorded for your account."
      >
        <SecurityActivity />
      </SettingsPanel>
    </SettingsShell>
  );
}
