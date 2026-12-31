import { test, expect } from '@playwright/test';
test('public financial experience switches scenarios and calculates synthetic payment examples', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('section[aria-labelledby="experience-title"]');
  await expect(section.getByRole('heading', { name: 'Digital asset Portfolio' })).toBeVisible();
  await expect(section.getByText('Total illustrative digital asset value', { exact: true }).locator('..').getByText('$25,000.00', { exact: true })).toBeVisible();
  await expect(section.getByText('(40.0%)', { exact: true })).toBeVisible();
  await expect(section.getByText('(60.0%)', { exact: true })).toBeVisible();
  // Decorative bars belong inside description-list values, not beside dt/dd elements.
  await expect(section.locator('dl > div > svg')).toHaveCount(0);
  await expect(section.locator('dl > div > dd[aria-hidden="true"] > svg[aria-hidden="true"]')).toHaveCount(2);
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


test('price and obligation scenarios remain separate from baseline financial states', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('section[aria-labelledby="experience-title"]');
  await section.getByRole('button', { name: '-20%', exact: true }).click();
  await expect(section.getByLabel('Modeled digital asset value: $22,000.00')).toBeVisible();
  await expect(section.getByText('Total illustrative digital asset value', { exact: true }).locator('..').getByText('$25,000.00', { exact: true })).toBeVisible();
  await section.getByRole('button', { name: '+20%', exact: true }).click();
  await expect(section.getByLabel('Modeled digital asset value: $28,000.00')).toBeVisible();
  await section.getByRole('button', { name: 'Treasury', exact: true }).click();
  await section.getByLabel('Hypothetical obligation in USD').fill('350000');
  await expect(section.getByText('$50,000.00', { exact: true })).toBeVisible();
  await expect(section.getByText('$0.00', { exact: true })).toBeVisible();
  await expect(section.getByText('$425,000.00', { exact: true })).toBeVisible();
  await section.getByLabel('Hypothetical obligation in USD').fill('-1');
  await expect(section.getByText('Enter a valid obligation to calculate an example.')).toBeVisible();
});


test('stablecoin price deviation and other market changes combine without changing the baseline', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('section[aria-labelledby="experience-title"]');
  const stablecoins = section.getByRole('group', { name: 'Stablecoin price deviation' });
  await stablecoins.getByRole('button', { name: 'Stablecoin -10%', exact: true }).click();
  await expect(section.getByLabel('Modeled digital asset value: $24,000.00')).toBeVisible();
  await section.getByRole('button', { name: '-20%', exact: true }).click();
  await expect(section.getByLabel('Modeled digital asset value: $21,000.00')).toBeVisible();
  await expect(section.getByText('Total illustrative digital asset value', { exact: true }).locator('..').getByText('$25,000.00', { exact: true })).toBeVisible();
  await section.getByRole('button', { name: 'Reset price scenario' }).click();
  await expect(stablecoins.getByRole('button', { name: 'Stablecoin 0%', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(section.getByLabel('Modeled digital asset value: $25,000.00')).toBeVisible();
});


test('synthetic payment inputs respect cent precision and the stated amount limit', async ({ page }) => {
  await page.goto('/');
  const section = page.locator('section[aria-labelledby="experience-title"]');
  await section.getByRole('button', { name: 'Payments', exact: true }).click();
  const input = section.getByLabel('Example amount in USD');
  for (const invalid of ['0', '0.001', '1000000', '1e3', '-1', '']) {
    await input.fill(invalid);
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(section.getByText('Illustrative recipient amount', { exact: true })).toHaveCount(0);
  }
  await input.fill('999999.99');
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await expect(section.getByText('$997,999.99', { exact: true })).toBeVisible();
  await input.fill('2.50');
  await expect(section.getByText('$2.49', { exact: true })).toBeVisible();
});
