import { defineConfig } from '@playwright/test';
import webConfig from './playwright.config';

export default defineConfig(webConfig, {
  testIgnore: [],
  testMatch: '**/neptlium-app-smoke.spec.ts',
  reporter: [['list'], ['html', { outputFolder: 'playwright-wealth-report', open: 'never' }]],
  outputDir: 'test-results-wealth',
  use: { baseURL: process.env.NEPTLIUM_APP_QA_URL ?? 'http://127.0.0.1:3001' },
  projects: [{ name: 'wealth-account-entry' }],
});
