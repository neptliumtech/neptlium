'use client';

import { useTheme, type ThemePreference } from '@neptlium/ui';

export function AppearanceControl() {
  const { preference, setPreference } = useTheme();
  return <label className="footer-appearance">
    <span>Appearance</span>
    <select value={preference} onChange={(event) => setPreference(event.currentTarget.value as ThemePreference)}>
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  </label>;
}
