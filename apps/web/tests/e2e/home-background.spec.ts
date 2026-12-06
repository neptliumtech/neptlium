import { expect, test } from '@playwright/test';

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`NXN home background is static, decorative and responsive (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const mediaRequests: string[] = [];
    page.on('request', request => {
      if (request.resourceType() === 'media') mediaRequests.push(request.url());
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const backdrop = page.locator('[data-nxn-backdrop]');
    await expect(backdrop).toBeVisible();
    await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /background motion/i })).toHaveCount(0);
    expect(mediaRequests).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
