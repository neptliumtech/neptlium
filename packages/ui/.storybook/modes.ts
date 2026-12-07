/** Chromatic capture modes. Dark is primary; Light is first-class, so every story is captured in both. */
export const themeModes = {
  dark: { theme: 'dark' },
  light: { theme: 'light' },
} as const;

/** Shell stories are also captured at the mobile and desktop acceptance widths. */
export const shellModes = {
  'dark 390': { theme: 'dark', viewport: 'mobile390' },
  'light 390': { theme: 'light', viewport: 'mobile390' },
  'dark 1440': { theme: 'dark', viewport: 'desktop1440' },
  'light 1440': { theme: 'light', viewport: 'desktop1440' },
} as const;
