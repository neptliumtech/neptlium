import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';
import { IdentityVerificationPanel } from '@/components/settings/IdentityVerificationPanel';
import { loadAccountStatus } from '@/lib/account/status';
import { requireUser } from '@/lib/auth';

export default async function VerificationSettingsPage() {
  await requireUser();
  const status = await loadAccountStatus();
  return (
    <SettingsShell
      title="Verification"
      description="Verification is separate from signing in and from setting up your profile."
    >
      <IdentityVerificationPanel status={status} />
      <SettingsPanel id="verification-about-heading" title="How verification works">
        <ul className="wx-settings-points">
          <li>
            You can use your dashboard and manage your profile without verifying your identity.
          </li>
          <li>Your status here only changes when Neptlium records a verification result.</li>
          <li>Confirming your email or finishing profile setup doesn’t verify your identity.</li>
        </ul>
      </SettingsPanel>
    </SettingsShell>
  );
}
