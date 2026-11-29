import { SettingsShell } from '@/components/settings/SettingsShell';
import { ThemeSwitcher } from '@/components/navigation/ThemeSwitcher';

export default function Page() {
  return <SettingsShell title="Appearance" description="Choose how Neptlium Capital looks on this device.">
    <section className="op-panel" aria-label="Appearance preferences">
      <h2>Choose your appearance</h2>
      <p>System follows your device’s light or dark setting.</p>
      <ThemeSwitcher />
    </section>
  </SettingsShell>;
}
