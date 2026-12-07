import { SettingsShell, TruthfulUnavailable } from '@/components/settings/SettingsShell';

export default function AddressSettingsPage() {
  return (
    <SettingsShell title="Addresses" description="Addresses saved to your account.">
      <TruthfulUnavailable
        title="Saved addresses aren’t available yet"
        detail="Neptlium doesn’t store addresses in settings yet, so there is nothing to show or edit here."
      />
    </SettingsShell>
  );
}
