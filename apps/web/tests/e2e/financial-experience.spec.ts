import { test, expect } from '@playwright/test';
test('public financial experience switches scenarios and calculates synthetic payment examples', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('section[aria-labelledby="experience-title"]');
  await expect(section.getByRole('heading', { name: 'Digital asset Portfolio' })).toBeVisible();
  await expect(section.getByText('$25,000.00', { exact: true })).toBeVisible();
  await expect(section.getByText('(40.0%)', { exact: true })).toBeVisible();
  await expect(section.getByText('(60.0%)', { exact: true })).toBeVisible();
  await section.getByRole('button', { name: 'Payments', exact: true }).click();
  await section.getByLabel('Example amount in USD').fill('2500');
  await expect(section.getByText('$2,495.00', { exact: true })).toBeVisible();
  await section.getByLabel('Example amount in USD').fill('-1');
  await expect(section.getByText('Enter a valid amount to calculate an example.')).toBeVisible();
  await section.getByRole('button', { name: 'Treasury', exact: true }).click();
  await expect(section.getByText('Pending settlement', { exact: true })).toBeVisible();
  await expect(section.getByText('$425,000.00', { exact: true })).toBeVisible();
  await expect(section.getByText('$300,000.00', { exact: false })).toBeVisible();
  await expect(section.getByText('Illustrative experience', { exact: false })).toBeVisible();
});
