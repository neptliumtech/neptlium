import { expect, test } from '@playwright/test';

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test(`Sovereign Depth background is decorative, responsive and motion-safe (${reducedMotion})`, async ({ page }) => {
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
    const image = backdrop.locator('img');
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute('alt', '');
    await image.evaluate((node: HTMLImageElement) => node.decode());
    expect(await image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
    await expect(backdrop.locator('svg')).toHaveCount(0);
    const depth = backdrop.locator('[data-cinematic-depth]');
    await expect(depth).toHaveCount(1);
    const motion = await depth.evaluate(node => ({name:getComputedStyle(node).animationName, iterations:getComputedStyle(node).animationIterationCount}));
    if (reducedMotion === 'reduce') expect(motion.name).toBe('none');
    else { expect(motion.name).not.toBe('none'); expect(motion.iterations).toBe('1'); }
    const hero = page.locator('section[aria-labelledby="home-title"]');
    const heroBounds = await hero.boundingBox();
    const artworkBounds = await image.boundingBox();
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
