import { expect, test } from '@playwright/test';
test('research workshop preserves independent theme selections without financial execution', async ({ page }) => {
  await page.goto('/investments');
  const workshop = page.getByRole('region', { name: 'Build a habit of asking better questions.' });
  const theme = workshop.getByLabel('Research theme');
  await expect(workshop.getByRole('checkbox')).toHaveCount(3);
  await workshop.getByRole('checkbox').first().check();
  await expect(workshop.getByRole('status')).toHaveText('1 of 3 questions marked as considered.');
  await theme.selectOption('energy-power');
  await expect(workshop.getByRole('status')).toHaveText('0 of 3 questions marked as considered.');
  await expect(workshop.getByRole('link', { name: 'Read collection' })).toHaveAttribute('href', '/investments/energy-power');
  await theme.selectOption('ai-compute');
  await expect(workshop.getByRole('checkbox').first()).toBeChecked();
  await workshop.getByRole('button', { name: 'Clear this theme' }).click();
  await expect(workshop.getByRole('status')).toHaveText('0 of 3 questions marked as considered.');
  await expect(workshop).toContainText('Nothing is submitted');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
