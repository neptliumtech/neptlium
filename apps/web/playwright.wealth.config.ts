import { defineConfig } from '@playwright/test';
import webConfig from './playwright.config';

export default defineConfig(webConfig, {
  testIgnore: [],
  testMatch: '**/neptlium-app-smoke.spec.ts',
  reporter: [['list'], ['html', { outputFolder: 'playwright-wealth-report', open: 'never' }]],
  outputDir: 'test-results-wealth',
  use: { baseURL: process.env.NEPTLIUM_APP_QA_URL ?? 'http://127.0.0.1:3001' },
  projects: [
    ...(webConfig.projects ?? []),
    { name: 'mobile-320', use: { viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true } },
    { name: 'mobile-430', use: { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true } },
    { name: 'tablet-1024', use: { viewport: { width: 1024, height: 900 } } },
    { name: 'desktop-1920', use: { viewport: { width: 1920, height: 1080 } } },
  ],
});
