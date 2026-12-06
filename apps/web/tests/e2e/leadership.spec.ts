import { expect, test } from '@playwright/test';

test('company visitors can reach leadership and partnership information', async ({ page }) => {
  await page.goto('/company');
  await page.locator('main').getByRole('link', { name: 'Leadership and partnerships' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Leadership & partnerships' }),
  ).toBeVisible();
  await expect(page.getByText('Chief Technology Officer', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Corporate governance' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Discuss a partnership' })).toHaveAttribute(
    'href',
    '/contact#partnerships',
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
});

test('unpublished profile slugs are absent from public routing and sitemap', async ({
  request,
}) => {
  const response = await request.get('/company/leadership/unpublished-example');
  expect(response.status()).toBe(404);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain('https://neptlium.com/company/leadership</loc>');
  expect(await sitemap.text()).not.toContain('/unpublished-example');
});
