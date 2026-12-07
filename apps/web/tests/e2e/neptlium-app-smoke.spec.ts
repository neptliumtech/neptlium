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

const verificationAppearances = [
  { preference: 'light', system: 'dark' },
  { preference: 'dark', system: 'light' },
  { preference: 'system', system: 'light' },
  { preference: 'system', system: 'dark' },
] as const;

for (const { preference, system } of verificationAppearances) {
  test(`post-registration verification stays legible in ${preference} with OS ${system}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: system, reducedMotion: 'reduce' });
    await page.addInitScript((value) => localStorage.setItem('neptlium-theme', value), preference);

    // UI regression fixture for an unconfirmed registration. It never returns a session.
    await page.route('https://example.supabase.co/auth/v1/signup**', (route) => route.fulfill({
      json: { user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated' } },
    }));
    let finishVerification!: () => void;
    const verificationPending = new Promise<void>((resolve) => { finishVerification = resolve; });
    await page.route('https://example.supabase.co/auth/v1/verify', async (route) => {
      await verificationPending;
      await route.fulfill({ status: 400, json: { code: 'otp_expired', message: 'Expired test code' } });
    });

    await page.goto('/auth/sign-up');
    await page.getByRole('textbox', { name: 'Email' }).fill('verification@example.invalid');
    await page.locator('input[type="password"]').fill('fixture-password-123');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', preference === 'system' ? system : preference);
    const verify = page.locator('button[aria-busy]');
    const contrast = () => verify.evaluate((button) => {
      const css = getComputedStyle(button);
      const linear = (value: number) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      const luminance = (color: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [red, green, blue] = ctx.getImageData(0, 0, 1, 1).data;
        return 0.2126 * linear(red / 255) + 0.7152 * linear(green / 255) + 0.0722 * linear(blue / 255);
      };
      const values = [luminance(css.color), luminance(css.backgroundColor)];
      return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
    });
    const assertContrast = async () => {
      await expect(verify).toHaveCSS('opacity', '1');
      expect(await contrast()).toBeGreaterThanOrEqual(4.5);
    };

    await assertContrast();
    await page.getByRole('textbox', { name: 'Email verification code' }).fill('123456');
    await page.keyboard.press('Tab');
    await expect(verify).toBeFocused();
    await expect(verify).toHaveCSS('outline-style', 'solid');
    await assertContrast();
    await verify.hover();
    await assertContrast();
    await page.mouse.down();
    await assertContrast();
    await page.mouse.up();
    try {
      await expect(verify).toHaveText('Verifying…');
      await expect(verify).toBeDisabled();
      await expect(verify).toHaveAttribute('aria-busy', 'true');
      await assertContrast();
      await page.screenshot({ path: testInfo.outputPath(`verification-${preference}-${system}.png`), fullPage: true });
    } finally {
      finishVerification();
    }
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('This code is invalid or has expired. Check the latest email or request a new code.');
    await expect(verify).toBeEnabled();
  });
}

test('password recovery opens with the invalid-link message and hydrates', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/forgot-password?error=recovery_link_invalid');
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await expect(page.getByText('That reset link is invalid or has expired.', { exact: false })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('password-recovery.png'), fullPage: true });
});
