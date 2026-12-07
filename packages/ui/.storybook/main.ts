import { fileURLToPath } from 'node:url';
import type { StorybookConfig } from '@storybook/react-vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { mergeConfig } from 'vite';

const mock = (file: string) => fileURLToPath(new URL(`./mocks/${file}`, import.meta.url));

const config: StorybookConfig = {
  framework: { name: '@storybook/react-vite', options: {} },
  stories: ['../stories/**/*.stories.@(ts|tsx)'],
  core: { disableTelemetry: true },
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      plugins: [react(), tailwindcss()],
      resolve: {
        // Shell primitives import Next.js routing; Storybook runs them against inert stand-ins.
        alias: [
          { find: /^next\/link$/, replacement: mock('next-link.tsx') },
          { find: /^next\/navigation$/, replacement: mock('next-navigation.tsx') },
        ],
      },
    }),
};

export default config;
