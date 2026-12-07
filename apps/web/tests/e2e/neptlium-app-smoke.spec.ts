import { expect, test } from '@playwright/test';
import { NXN_MARK_PATH, NXN_VIEWBOX } from '../../../../packages/ui/src/shell/brandGeometry';

for (const preference of ['light', 'dark', 'system'] as const) {
  test(`Wealth sign-in uses Sovereign NXN in ${preference} appearance`, async ({ page }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.addInitScript((appearance) => {
      localStorage.setItem('neptlium-theme', appearance);
    }, preference);

    const response = await page.goto('/auth/sign-in');
    expect(response?.status()).toBe(200);
    const root = page.locator('html');
    const heading = page.getByRole('heading', { name: 'Sign in', exact: true });
    const email = page.getByRole('textbox', { name: 'Email' });
    const emblem = page.getByRole('img', { name: 'Neptlium', exact: true });
    const resolvedTheme = preference === 'dark' ? 'dark' : 'light';
    await expect(root).toHaveAttribute('data-neptlium-surface', 'wealth');
    await expect(root).toHaveAttribute('data-theme-preference', preference);
    await expect(root).toHaveAttribute('data-theme', resolvedTheme);
    await expect(root).toHaveCSS('color-scheme', resolvedTheme);
    await expect(heading).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible();
    await expect(emblem).toHaveAttribute('viewBox', NXN_VIEWBOX);
    await expect(emblem.locator('path')).toHaveAttribute('d', NXN_MARK_PATH);

    await expect(page.locator('body')).toHaveCSS('font-size', '15px');
    await expect(heading).toHaveCSS('font-family', /Neptlium Geist/);
    expect(await page.evaluate(async () => {
      const fonts = await document.fonts.load('400 15px "Neptlium Geist"', 'Neptlium');
      return fonts.some((font) => font.status === 'loaded');
    })).toBe(true);
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      resolvedTheme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(16, 18, 20)',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => document.documentElement.clientWidth),
    );

    const privacy = page.getByRole('link', { name: 'Privacy', exact: true });
    await expect(privacy).toHaveCSS('color', resolvedTheme === 'light' ? 'rgb(66, 71, 76)' : 'rgb(191, 197, 203)');
    expect((await privacy.boundingBox())?.height).toBeGreaterThanOrEqual(24);

    await page.keyboard.press('Tab');
    await expect(email).toBeFocused();
    await expect(email).toHaveCSS('outline-style', 'solid');
    await expect(email).toHaveCSS('outline-width', '2px');
    await expect(email).toHaveCSS(
      'outline-color',
      resolvedTheme === 'light' ? 'rgb(0, 92, 87)' : 'rgb(220, 238, 235)',
    );
    await page.screenshot({ path: testInfo.outputPath(`sign-in-${preference}.png`), fullPage: true, animations: 'disabled' });

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(root).toHaveAttribute('data-theme', preference === 'system' ? 'dark' : resolvedTheme);
    expect(pageErrors).toEqual([]);
  });
}

test('unauthenticated dashboard redirects to sign-in', async ({ page }) => {
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/auth\/sign-in(?:\?|$)/);
});

test('sign-up form renders without creating an account', async ({ page }) => {
  const response = await page.goto('/auth/sign-up');
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
});

test('shared Wealth actions retain visible keyboard focus', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/unauthorized');
  await page.keyboard.press('Tab');
  const dashboard = page.getByRole('link', { name: 'Return to Dashboard' });
  await expect(dashboard).toBeFocused();
  await expect(dashboard).toHaveCSS('outline-style', 'solid');
  await expect(dashboard).toHaveCSS('outline-color', 'rgb(0, 92, 87)');
  await page.keyboard.press('Tab');
  const signOut = page.getByRole('button', { name: 'Sign Out' });
  await expect(signOut).toBeFocused();
  await expect(signOut).toHaveCSS('outline-style', 'solid');
});
