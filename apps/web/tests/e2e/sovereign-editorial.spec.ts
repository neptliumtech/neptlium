import { expect, test } from '@playwright/test';

const routes = [
  ['/', ['capital', 'treasury']],
  ['/solutions', ['capital', 'treasury']],
  ['/capital', ['capital']],
  ['/treasury', ['treasury']],
  ['/institutional', ['institutional']],
  ['/company', ['company']],
  ['/trust', []],
  ['/contact', []],
] as const;

for (const appearance of ['light', 'dark'] as const) {
  test.describe(`Sovereign editorial / ${appearance}`, () => {
    test.use({ colorScheme: appearance, reducedMotion: 'reduce' });
    for (const [route, assets] of routes) {
      test(`${route} preserves the public reading experience`, async ({ page }, info) => {
        await page.addInitScript((preference) => localStorage.setItem('neptlium-theme', preference), appearance);
        const response = await page.goto(route);
        expect(response?.status()).toBe(200);
        await expect(page.locator('html')).toHaveAttribute('data-theme', appearance);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('header')).toBeVisible();
        await expect(page.locator('footer')).toBeVisible();
        for (const id of assets) {
          const figure = page.locator(`figure[data-kind="${id}"]`).first();
          await figure.scrollIntoViewIfNeeded();
          await expect(figure.locator('figcaption')).toHaveText('Conceptual artwork');
          await expect.poll(() => figure.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; window.scrollTo(0, 0); });
        await page.screenshot({ path: info.outputPath('editorial.png'), fullPage: true, animations: 'disabled' });
      });
    }
  });
}
