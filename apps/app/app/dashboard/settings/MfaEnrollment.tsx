import { Badge } from '@neptlium/ui';
import { SettingsPanel } from '@/components/settings/SettingsShell';

/** No factor can be added or removed here until a governed enrollment flow exists. */
export function MfaEnrollment() {
  return (
    <SettingsPanel
      id="mfa-heading"
      title="Two-step verification"
      description="A second step, such as an authenticator app, when you sign in."
      action={<Badge tone="neutral">Not available yet</Badge>}
    >
      <div className="op-empty-row">
        <strong>Two-step verification isn’t available yet</strong>
        <span>
          You can’t add an authenticator app or security key to your Neptlium account yet. Nothing
          has been set up, and signing in uses your email and password.
        </span>
      </div>
    </SettingsPanel>
  );
}
