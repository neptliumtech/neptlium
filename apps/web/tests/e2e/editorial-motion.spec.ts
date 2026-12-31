import { expect, test } from '@playwright/test';

test('editorial scenes enhance native scrolling without hiding content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const scenes = page.locator('[data-editorial-scene]');
  await expect(scenes).toHaveCount(5);
  for (const scene of await scenes.all()) {
    await scene.scrollIntoViewIfNeeded();
    await expect(scene).toHaveAttribute('data-editorial-entered', 'true');
    await expect(scene.getByRole('heading', { level: 2 }).first()).toBeVisible();
  }
});

test('reduced motion retains editorial destinations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('[data-editorial-scene]')).toHaveCount(5);
  await expect(page.locator('[data-editorial-entered]')).toHaveCount(0);
  await expect(page.locator('#business-title')).toBeVisible();
});
