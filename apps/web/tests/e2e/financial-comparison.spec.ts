import { expect, test } from '@playwright/test';

test('portfolio comparison updates using independent synthetic price changes', async ({ page }) => {
  await page.goto('/portfolio');
  const figure = page.getByRole('figure', { name: 'Illustrative baseline and modeled asset value comparison' });
  await expect(figure).toContainText('$25,000.00');
  await page.getByRole('group', { name: 'Other digital asset price change' }).getByRole('button', { name: '-20%', exact: true }).click();
  await expect(figure).toContainText('$22,000.00');
  await expect(figure).toContainText('-12.0%');
  await page.getByRole('button', { name: 'Reset price scenario' }).click();
  await expect(figure).toContainText('0.0%');
});

test('treasury coverage excludes reserved and pending funds', async ({ page }) => {
  await page.goto('/treasury');
  await page.getByLabel('Hypothetical obligation in USD').fill('400000');
  await expect(page.getByRole('figure', { name: 'Illustrative obligation coverage' })).toContainText('75.0% covered');
  await page.getByLabel('Hypothetical obligation in USD').fill('0');
  await expect(page.getByRole('figure', { name: 'Illustrative obligation coverage' })).toHaveCount(0);
});
