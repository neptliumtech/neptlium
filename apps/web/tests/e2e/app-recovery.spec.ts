import { expect, test } from '@playwright/test';

const baseURL = process.env.NEPTLIUM_APP_QA_URL ?? 'http://127.0.0.1:3001';
const widths = [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920];
const appearances = [
  ['light', 'dark'],
  ['dark', 'light'],
  ['system', 'light'],
  ['system', 'dark'],
] as const;

for (const width of widths) {
  for (const [preference, system] of appearances) {
    test(`recovery stays consistent at ${width}px with ${preference} over ${system}`, async ({
      browser,
    }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop-1440', 'The cases provide their own viewport matrix.');
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: system });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && /hydrat|React error #(?:418|423|425)/i.test(message.text())) {
          errors.push(message.text());
        }
      });
      await page.addInitScript((value) => localStorage.setItem('neptlium-theme', value), preference);

      try {
        await page.goto(`${baseURL}/auth/sign-in`);
        await page.getByRole('link', { name: 'Forgot password?' }).click();
        await expect(page).toHaveURL(/\/forgot-password$/);
        const recoveryHeading = page.getByRole('heading', { name: 'Reset your password' });
        await expect(recoveryHeading).toBeVisible();

        for (const route of ['/auth/recovery', '/forgot-password', '/auth/recovery']) {
          const response = await page.goto(baseURL + route);
          expect(response?.status()).toBe(200);
          await expect(recoveryHeading).toBeVisible();
          await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveCount(1);
          await expect(page.locator('html')).toHaveAttribute(
            'data-theme',
            preference === 'system' ? system : preference,
          );
          const invalid = page.getByText('That reset link is invalid or has expired.', { exact: false });
          if (route === '/auth/recovery') await expect(invalid).toBeVisible();
          else await expect(invalid).toHaveCount(0);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
        }

        await page.getByRole('textbox', { name: 'Email' }).fill('invalid');
        await page.getByRole('textbox', { name: 'Email' }).focus();
        await page.keyboard.press('Tab');
        const submit = page.getByRole('button', { name: 'Send reset link' });
        await expect(submit).toBeFocused();
        await expect(submit).toHaveCSS('outline-style', 'solid');
        await expect(submit).toHaveCSS('outline-width', '2px');
        await page.keyboard.press('Enter');
        await expect(page.getByText('Enter a valid email address.')).toBeVisible();
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    });
  }
}
