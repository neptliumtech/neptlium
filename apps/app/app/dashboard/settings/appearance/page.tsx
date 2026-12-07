import { SettingsPanel, SettingsShell } from '@/components/settings/SettingsShell';
import { ThemeStatus, ThemeSwitcher } from '@/components/navigation/ThemeSwitcher';

export default function Page() {
  return (
    <SettingsShell title="Appearance" description="Choose how Neptlium Wealth looks on this device.">
      <SettingsPanel
        id="appearance-theme-heading"
        title="Theme"
        description="Dark is the primary Neptlium appearance. Light and System are fully supported."
      >
        <ThemeSwitcher />
        <ThemeStatus />
      </SettingsPanel>
      <SettingsPanel id="appearance-storage-heading" title="Where your choice is saved">
        <dl className="wx-settings-facts">
          <div>
            <dt>Saved</dt>
            <dd>In this browser on this device</dd>
          </div>
          <div>
            <dt>Synced to your account</dt>
            <dd>No. Other devices and browsers keep their own setting.</dd>
          </div>
          <div>
            <dt>Stored as</dt>
            <dd>
              <code>neptlium-theme</code> in your browser’s local storage
            </dd>
          </div>
        </dl>
      </SettingsPanel>
    </SettingsShell>
  );
}
