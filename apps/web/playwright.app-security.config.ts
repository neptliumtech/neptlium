import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/app-security',
  timeout: 45000,
  use: { browserName: 'chromium', trace: 'retain-on-failure' },
  reporter: 'list',
});
