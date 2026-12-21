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
    await expect(backdrop).toHaveAttribute('data-hero-artwork', 'true');
    await expect(backdrop.locator('img, picture, figure')).toHaveCount(0);
    await expect(backdrop).toHaveCSS('position', 'absolute');
    await expect(backdrop).toHaveCSS('background-size', /^cover(?:, cover)*$/);
    await expect(backdrop).toHaveCSS('pointer-events', 'none');
    expect(await backdrop.evaluate(node => getComputedStyle(node).backgroundImage)).toMatch(/home-architecture-(640|1280)\.webp/);
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some(entry => /home-architecture-(640|1280)\.webp/.test(entry.name)))).toBe(true);
    await expect(backdrop.locator('svg')).toHaveCount(0);
    const hero = page.locator('section[aria-labelledby="home-title"]');
    const heroBounds = await hero.boundingBox();
    const artworkBounds = await backdrop.boundingBox();
    expect(heroBounds).not.toBeNull();
    expect(artworkBounds).not.toBeNull();
    expect(artworkBounds!.width).toBeCloseTo(heroBounds!.width, 0);
    expect(artworkBounds!.height).toBeCloseTo(heroBounds!.height, 0);
    expect(artworkBounds!.x).toBeCloseTo(heroBounds!.x, 0);
    expect(artworkBounds!.y).toBeCloseTo(heroBounds!.y, 0);
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /background motion/i })).toHaveCount(0);
    expect(mediaRequests).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}
