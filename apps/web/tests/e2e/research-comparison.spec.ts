import { expect, test } from '@playwright/test';
test('research comparison selects distinct educational collections and updates risks and links', async ({ page }) => {
  await page.goto('/investments');
  const comparison = page.getByRole('region', { name: 'Compare the questions, not promised returns.' });
  const first = comparison.getByLabel('First research theme');
  const second = comparison.getByLabel('Second research theme');
  await expect(first).toHaveValue('ai-compute');
  await expect(second).toHaveValue('cloud-software');
  await expect(second.locator('option[value="ai-compute"]')).toBeDisabled();
  await first.selectOption('energy-power');
  await expect(comparison.getByRole('heading', { name: 'Energy & Power', exact: true })).toBeVisible();
  await expect(comparison.getByRole('link', { name: 'Read Energy & Power collection' })).toHaveAttribute('href', '/investments/energy-power');
  await expect(comparison).toContainText('project execution');
  await expect(second.locator('option[value="energy-power"]')).toBeDisabled();
  await expect(comparison).toContainText('No scores, market data');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
