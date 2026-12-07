import type { Decorator, Preview } from '@storybook/react-vite';
import { NavigationMockProvider } from './mocks/next-navigation';
import { themeModes } from './modes';
import './preview.css';

type Theme = 'dark' | 'light';

/** Applies the theme the same way the shared ThemeProvider does: data-theme and color-scheme on <html>. */
const withTheme: Decorator = (Story, context) => {
  const theme: Theme = context.globals.theme === 'light' ? 'light' : 'dark';
  // Applied before the story renders so the first paint (and any visual snapshot) uses the selected theme.
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.themePreference = theme;
  root.style.colorScheme = theme;
  return <Story />;
};

/** Capital surfaces opt into the nxs-capital scope through AppShell; stories render inside the same scope. */
const withCapitalScope: Decorator = (Story, context) => {
  const pathname =
    typeof context.parameters.pathname === 'string' ? context.parameters.pathname : undefined;
  return (
    <NavigationMockProvider {...(pathname ? { pathname } : {})}>
      <div className="nxs-capital">
        <Story />
      </div>
    </NavigationMockProvider>
  );
};

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Neptlium appearance',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'dark', title: 'Dark', icon: 'moon' },
          { value: 'light', title: 'Light', icon: 'sun' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'dark' },
  decorators: [withCapitalScope, withTheme],
  parameters: {
    layout: 'padded',
    controls: { matchers: { color: /(background|color)$/i } },
    backgrounds: { disable: true },
    viewport: {
      options: {
        mobile390: {
          name: 'Mobile 390',
          styles: { width: '390px', height: '844px' },
          type: 'mobile',
        },
        rail1024: {
          name: 'Rail 1024',
          styles: { width: '1024px', height: '768px' },
          type: 'tablet',
        },
        desktop1440: {
          name: 'Desktop 1440',
          styles: { width: '1440px', height: '900px' },
          type: 'desktop',
        },
      },
    },
    chromatic: { modes: themeModes },
  },
};

export default preview;
