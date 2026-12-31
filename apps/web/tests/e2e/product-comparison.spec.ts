import { expect, test } from '@playwright/test';

for (const route of ['/solutions', '/products']) {
  test(`${route} explains distinct financial domains without implying activation`, async ({ page }) => {
    await page.goto(route);
    const comparison = page.getByRole('region', { name: 'Compare financial domains' });
    await expect(comparison.getByRole('article')).toHaveCount(6);
    for (const [name, destination] of [
      ['Capital', '/capital'], ['Portfolio', '/portfolio'], ['Investments', '/investments'],
      ['Treasury', '/treasury'], ['Payments', '/payments'], ['Institutional', '/institutional'],
    ]) {
      const card = comparison.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
      await expect(card).toHaveCount(1);
      await expect(card.getByRole('link', { name: 'Explore ' + name, exact: true })).toHaveAttribute('href', destination);
      await expect(card.getByText('Availability boundary', { exact: true })).toBeVisible();
    }
    await expect(comparison).toContainText('Planned only.');
    await expect(comparison).toContainText('Market values are not available cash');
    await expect(comparison.locator('form, input, button')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
  });
}
