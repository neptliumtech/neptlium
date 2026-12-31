import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { releaseRoutes } from '../public-routes';

async function audit(page: Page, info: TestInfo, state: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const { violations, incomplete, passes } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'])
    .analyze();
  const findings = (rules: typeof violations) => rules.map(({ id, impact, helpUrl, nodes }) => ({
    id, impact, helpUrl, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
  }));
  const result = { state, passes: passes.length, violations: findings(violations), incomplete: findings(incomplete) };
  await info.attach('axe-' + state, { body: JSON.stringify(result), contentType: 'application/json' });
  expect.soft(result.violations, state).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(value => localStorage.setItem('neptlium-theme', value), theme);
    });
    for (const route of releaseRoutes) {
      test('WCAG 2.2 AA ' + route, async ({ page }, info) => {
        const response = await page.goto(route);
        expect(response?.ok()).toBe(true);
        expect(new URL(page.url()).pathname).toBe(route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await audit(page, info, 'page');
      });
    }
    test('navigation disclosures', async ({ page }, info) => {
      await page.goto('/');
      const open = page.getByRole('button', { name: 'Open navigation', exact: true });
      if (await open.isVisible()) {
        await open.click();
        const dialog = page.getByRole('dialog', { name: 'Navigation' });
        await expect(dialog).toBeVisible();
        await audit(page, info, 'navigation');
        await dialog.getByRole('button', { name: 'Explore Solutions' }).click();
        await audit(page, info, 'solutions');
      } else {
        const nav = page.getByRole('navigation', { name: 'Primary navigation' });
        for (const label of ['Solutions', 'Company']) {
          const button = nav.getByRole('button', { name: 'Open ' + label + ' menu' });
          await nav.getByRole('link', { name: label, exact: true }).focus();
          await expect(button).toHaveAttribute('aria-expanded', 'true');
          await audit(page, info, label);
          await page.keyboard.press('Escape');
        }
      }
    });
    test('illustrative payments and treasury', async ({ page }, info) => {
      await page.goto('/');
      const demo = page.locator('section[aria-labelledby="experience-title"]');
      await demo.getByRole('button', { name: 'Payments', exact: true }).click();
      const amount = demo.getByLabel('Example amount in USD');
      await amount.fill('-1');
      await expect(amount).toHaveAttribute('aria-invalid', 'true');
      await audit(page, info, 'invalid-payment');
      await amount.fill('2500');
      await expect(amount).toHaveAttribute('aria-invalid', 'false');
      await audit(page, info, 'payment');
      await demo.getByRole('button', { name: 'Treasury', exact: true }).click();
      await expect(demo.getByText('Pending settlement', { exact: true })).toBeVisible();
      await audit(page, info, 'treasury');
    });
    test('audience form selection', async ({ page }, info) => {
      await page.goto('/solutions');
      await page.getByRole('radio', { name: /^Business/ }).check();
      await expect(page.getByRole('heading', { name: 'Business next steps' })).toBeVisible();
      await audit(page, info, 'business');
    });
  });
}
