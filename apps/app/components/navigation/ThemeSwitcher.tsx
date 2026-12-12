'use client';

import { useEffect, useState } from 'react';
import { Laptop, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTheme, type ThemePreference } from '@neptlium/ui';

const items: ReadonlyArray<readonly [ThemePreference, LucideIcon, string, string]> = [
  ['dark', Moon, 'Dark', 'The primary Neptlium appearance'],
  ['light', Sun, 'Light', 'A neutral light palette'],
  ['system', Laptop, 'System', 'Follows your device setting'],
];

export function ThemeSwitcher() {
  const { preference, setPreference } = useTheme();

  return <div className="theme-switcher" role="group" aria-label="Appearance">
    {items.map(([value, Icon, label, detail]) => <button key={value} type="button" onClick={() => setPreference(value)} aria-pressed={preference === value} data-preview={value}>
      <span className="theme-switcher-preview" aria-hidden="true"><i /><i /><i /></span>
      <span className="theme-switcher-label"><Icon size={15} aria-hidden="true"/><strong>{label}</strong></span>
      <small>{detail}</small>
    </button>)}
  </div>;
}

/** Describes the appearance currently applied. Rendered after hydration so it never reports a guessed preference. */
export function ThemeStatus() {
  const { preference, resolved } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <p className="wx-settings-note" aria-live="polite">&nbsp;</p>;
  const shown = resolved === 'dark' ? 'Dark' : 'Light';
  return <p className="wx-settings-note" aria-live="polite">
    {preference === 'system'
      ? `Showing ${shown} because your device is set to ${resolved}.`
      : `Showing ${shown}. This stays the same whatever your device is set to.`}
  </p>;
}
