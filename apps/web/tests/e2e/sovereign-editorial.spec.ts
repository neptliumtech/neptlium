import { expect, test } from '@playwright/test';

const routes = [
  ['/', ['capital', 'treasury', 'capital-investments', 'capital-portfolio', 'capital-allocation', 'capital-intelligence', 'treasury-payments', 'treasury-operations', 'treasury-visibility', 'ai-compute', 'cloud-software', 'digital-infrastructure']],
  ['/investments', ['capital-investments', 'ai-compute', 'cloud-software', 'digital-infrastructure', 'energy-power', 'global-innovation']],
  ['/investments/ai-compute', ['ai-compute']],
  ['/investments/cloud-software', ['cloud-software']],
  ['/investments/digital-infrastructure', ['digital-infrastructure']],
  ['/investments/energy-power', ['energy-power']],
  ['/investments/global-innovation', ['global-innovation']],
  ['/learn', ['capital-intelligence']],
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
        await expect(page.locator('img[src*="/marketing/sovereign/"], picture source[srcset*="/marketing/sovereign/"]')).toHaveCount(0);
        for (const id of assets) {
          const backdrop = page.locator(`[data-artwork-backdrop][data-kind="${id}"]`).first();
          await backdrop.scrollIntoViewIfNeeded();
          await expect(backdrop).toHaveAttribute('aria-hidden', 'true');
          await expect(backdrop).toHaveCSS('position', 'absolute');
          await expect(backdrop).toHaveCSS('background-size', /^cover(?:, cover)*$/);
          await expect(backdrop).toHaveCSS('pointer-events', 'none');
          await expect(backdrop.locator('img, picture, figure')).toHaveCount(0);
          const surface = backdrop.locator('..');
          await expect(surface.locator('[data-artwork-disclosure]').first()).toHaveText(/Conceptual (artwork|industry imagery)/);
          const bounds = await backdrop.boundingBox();
          const parentBounds = await surface.boundingBox();
          expect(bounds).not.toBeNull();
          expect(parentBounds).not.toBeNull();
          expect(Math.abs(bounds!.width - parentBounds!.width)).toBeLessThanOrEqual(2);
          expect(Math.abs(bounds!.height - parentBounds!.height)).toBeLessThanOrEqual(2);
          expect(Math.abs(bounds!.x - parentBounds!.x)).toBeLessThanOrEqual(2);
          expect(Math.abs(bounds!.y - parentBounds!.y)).toBeLessThanOrEqual(2);
          expect(await backdrop.evaluate(node => getComputedStyle(node).backgroundImage)).toContain(`/marketing/sovereign/${id}-`);
          await expect.poll(() => page.evaluate(kind => performance.getEntriesByType('resource').some(entry => entry.name.includes(`/marketing/sovereign/${kind}-`)), id)).toBe(true);
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; window.scrollTo(0, 0); });
        await page.screenshot({ path: info.outputPath('editorial.png'), fullPage: true, animations: 'disabled' });
      });
    }
  });
}
