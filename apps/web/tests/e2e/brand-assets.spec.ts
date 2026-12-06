import { expect, test } from '@playwright/test';

test('company brand materials are legible, downloadable and accessible', async ({ page, request }) => {
  await page.goto('/company');
  await page.locator('main').getByRole('link', { name: 'Brand assets', exact: true }).click();
  await expect(page).toHaveURL(/\/company\/brand\/?$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Neptlium identity.');
  const svg = page.getByRole('link', { name: 'Download Horizontal / light background SVG' });
  const png = page.getByRole('link', { name: 'Download Horizontal / light background PNG' });
  for (const link of [svg, png]) {
    await expect(link).toHaveAttribute('download', '');
    const response = await request.get((await link.getAttribute('href'))!);
    expect(response.ok()).toBe(true);
    await expect(link).toBeVisible();
  }
  await expect(page.getByRole('link', { name: '16 × 16 PNG' })).toBeVisible();
  await expect(page.locator('.site-header')).toHaveCSS('background-color', 'rgb(16, 18, 20)');
  await expect(page.locator('.site-header .brand-mark path')).toHaveCSS('fill', 'rgb(191, 197, 203)');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
