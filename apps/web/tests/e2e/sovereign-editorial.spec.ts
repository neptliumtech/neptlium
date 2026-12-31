import { expect, test } from '@playwright/test';

const routes = [
  ['/', ['capital', 'treasury']],
  ['/investments', ['capital-investments']],
  ['/portfolio', ['capital-portfolio']],
  ['/allocation', ['capital-allocation']],
  ['/intelligence', ['capital-intelligence']],
  ['/solutions', ['capital', 'treasury']],
  ['/capital', ['capital', 'capital-investments', 'capital-portfolio', 'capital-allocation', 'capital-intelligence']],
  ['/treasury', ['treasury', 'treasury-payments', 'treasury-operations', 'treasury-visibility']],
  ['/institutional', ['institutional']],
  ['/payments', ['treasury-payments']],
  ['/solutions/treasury-coordination', ['treasury-operations']],
  ['/solutions/capital-visibility', ['treasury-visibility']],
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
        const header = page.locator('.site-header');
        await expect(header).toHaveCSS('background-color', 'rgb(16, 18, 20)');
        await expect(header.getByRole('link', { name: 'Get started', exact: true }).filter({ visible: true })).toHaveCount(1);
        if (info.project.use.viewport!.width < 980) {
          await header.getByRole('button', { name: 'Open navigation' }).click();
          const dialog = page.getByRole('dialog', { name: 'Navigation' });
          await expect(dialog.locator('.mobile-command-head')).toHaveCSS('background-color', 'rgb(16, 18, 20)');
          await expect(dialog.getByRole('link', { name: 'Get started', exact: true })).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(dialog).toBeHidden();
        }
        await expect(page.locator('footer')).toBeVisible();
        if (route === '/') {
          for (const audience of ['investors-title', 'business-title']) {
            const overview = page.locator(`section[aria-labelledby="${audience}"] [class*="compactDiscovery"]`);
            await expect(overview).toBeVisible();
            await expect(overview.locator('figure')).toHaveCount(0);
            expect(await overview.getByRole('link').count()).toBe(audience === 'investors-title' ? 4 : 3);
          }
        }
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
