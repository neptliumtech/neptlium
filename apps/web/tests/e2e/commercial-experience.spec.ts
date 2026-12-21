import { expect, test } from '@playwright/test';
import { SITE } from '../../lib/content/site';

test('commercial information is clear and accessible with audience-specific routes', async ({ page }) => {
  await page.goto('/');
  const summary = page.getByRole('region', { name: 'Know what fits before you begin.' });
  await summary.getByRole('link', { name: 'Compare access and terms' }).click();
  await expect(page).toHaveURL(/\/pricing#access-options$/);
  const paths = page.getByRole('region', { name: 'Access by audience.' });
  await expect(paths.getByRole('heading', { level: 3 })).toHaveCount(3);
  for (const [name, href] of [
    ['Create an account', SITE.personalSignUpUrl],
    ['Discuss Treasury', '/contact#treasury'],
    ['Treasury access', SITE.businessAppUrl],
    ['Discuss requirements', '/contact#institutional'],
  ]) {
    const link = paths.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole('region', { name: 'Memberships, offers and concessions' }).getByRole('heading', { level: 3 })).toHaveCount(4);
  await expect(page.getByText('No public membership price, introductory discount, cashback or promotional reward is offered on this page.')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.getByRole('main').locator('a[href*="checkout"], form')).toHaveCount(0);
});

test('solutions, business and investment content preserve truthful, useful journeys', async ({ page }) => {
  await page.goto('/solutions');
  const directory = page.getByRole('region', { name: 'Explore by financial need.' });
  await expect(directory.locator('article')).toHaveCount(7);
  await expect(directory).toContainText('not a catalogue of purchasable services');
  await directory.getByRole('link', { name: 'Explore business treasury' }).click();
  await expect(page).toHaveURL(/\/treasury$/);
  const workflow = page.getByRole('region', { name: 'From a business obligation to a clear record.' });
  await expect(workflow.getByRole('listitem')).toHaveCount(4);
  await expect(workflow).toContainText('not a live account');
  await expect(workflow.getByRole('link', { name: 'Discuss financial operations' })).toHaveAttribute('href', '/contact#treasury');
  await page.goto('/capital');
  await expect(page.getByRole('region', { name: 'From an investment idea to an informed decision.' }).getByRole('listitem')).toHaveCount(4);
  await page.goto('/investments#plans');
  const plans = page.locator('#plans');
  for (const name of ['Reserve', 'Income', 'Balanced', 'Growth']) {
    const plan = plans.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await expect(plan).toContainText('Proposed · Not available');
    await expect(plan).toContainText('Costs and liquidity');
  }
  await expect(plans.getByRole('link', { name: 'Understand costs and terms' })).toHaveAttribute('href', '/pricing#investments');
});

test('narrow-screen commercial routes avoid horizontal overflow with doubled type and reduced motion', async ({ page }, testInfo) => {
  if (testInfo.project.name !== 'mobile-390') test.skip();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 360, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const route of ['/pricing', '/solutions', '/capital', '/treasury', '/investments']) {
      await page.goto(route);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
      await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
    }
  }
});
