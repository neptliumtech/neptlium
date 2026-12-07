'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (value: ThemePreference) => void;
}

const STORAGE_KEY = 'neptlium-theme';
const APPEARANCE_COOKIE = 'neptlium-appearance';

// Appearance only. Never use this shared cookie for identity, sessions or authority.
function officialAppearanceHost(): boolean {
  return window.location.protocol === 'https:' &&
    ['neptlium.com', 'www.neptlium.com', 'app.neptlium.com'].includes(window.location.hostname);
}

function readPreference(): ThemePreference {
  let stored: string | null = null;
  if (officialAppearanceHost()) {
    const value = document.cookie.split(';').map(part => part.trim())
      .find(part => part.startsWith(APPEARANCE_COOKIE + '='))?.split('=')[1];
    if (value === 'light' || value === 'dark' || value === 'system') return value;
  }
  try { stored = window.localStorage.getItem(STORAGE_KEY); } catch { /* unavailable storage */ }
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

function persistPreference(value: ThemePreference): void {
  try { window.localStorage.setItem(STORAGE_KEY, value); } catch { /* unavailable storage */ }
  if (officialAppearanceHost()) {
    document.cookie = APPEARANCE_COOKIE + '=' + value +
      '; Domain=neptlium.com; Path=/; Max-Age=31536000; Secure; SameSite=Lax';
  }
}
const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(preference: ThemePreference): ResolvedTheme {
  const resolved = preference === 'system' ? systemTheme() : preference;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.style.colorScheme = resolved;
  return resolved;
}

export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [resolved, setResolved] = useState<ResolvedTheme>('dark');

  useEffect(() => {
    const initial = readPreference();
    setPreferenceState(initial);
    setResolved(applyTheme(initial));

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (readPreference() === 'system') {
        setResolved(applyTheme('system'));
      }
    };
    media.addEventListener('change', onSystemChange);
    const refreshPreference = () => {
      const next = readPreference();
      setPreferenceState(next);
      setResolved(applyTheme(next));
    };
    window.addEventListener('pageshow', refreshPreference);
    window.addEventListener('focus', refreshPreference);
    return () => {
      media.removeEventListener('change', onSystemChange);
      window.removeEventListener('pageshow', refreshPreference);
      window.removeEventListener('focus', refreshPreference);
    };
  }, []);

  const setPreference = useCallback((value: ThemePreference) => {
    persistPreference(value);
    setPreferenceState(value);
    setResolved(applyTheme(value));
  }, []);

  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}

export const themeBootScript = `(() => {
  try {
    let stored = null;
    if (location.protocol === 'https:' &&
        ['neptlium.com', 'www.neptlium.com', 'app.neptlium.com'].includes(location.hostname)) {
      const cookie = document.cookie.split(';').map(part => part.trim())
        .find(part => part.startsWith('neptlium-appearance='))?.split('=')[1];
      if (cookie === 'light' || cookie === 'dark' || cookie === 'system') stored = cookie;
    }
    if (stored === null) {
      try { stored = localStorage.getItem('neptlium-theme'); } catch (_) {}
    }
    const preference = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
    const resolved = preference === 'system'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : preference;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = preference;
    document.documentElement.style.colorScheme = resolved;
  } catch (_) {
    const resolved = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themePreference = 'system';
    document.documentElement.style.colorScheme = resolved;
  }
})();`;
