import { expect, test } from '@playwright/test';

test('audience selection gives truthful next steps without submitting data', async ({ page }) => {
  await page.goto('/solutions');
  const guide = page.getByRole('region', { name: 'Choose the experience that fits your needs.' });
  await expect(guide.getByRole('heading', { name: 'Choose a financial context' })).toBeVisible();
  for (const [audience, explore, action, destination] of [
    ['Personal', '/personal', 'Continue to personal account access', 'https://app.neptlium.com/auth/sign-up'],
    ['Business', '/business', 'Continue to business account access', 'https://treasury.neptlium.com'],
    ['Institutional', '/institutional', 'Discuss institutional requirements', '/contact'],
  ]) {
    await guide.getByRole('radio', { name: new RegExp('^' + audience) }).check();
    await expect(guide.getByRole('heading', { name: audience + ' next steps' })).toBeVisible();
    await expect(guide.getByRole('link', { name: 'Explore ' + audience, exact: true })).toHaveAttribute('href', explore);
    // Compare the complete literal destination, never a URL regular expression.
    const actionLink = guide.getByRole('link', { name: action, exact: true });
    await expect(actionLink).toBeVisible();
    await expect.poll(() => actionLink.getAttribute('href')).toBe(destination);
  }
  await expect(guide.getByText('This is a planned offering.', { exact: false }).first()).toBeVisible();
  await guide.getByRole('button', { name: 'Clear selection' }).click();
  await expect(guide.getByRole('heading', { name: 'Choose a financial context' })).toBeVisible();
  await expect(guide.locator('input:checked')).toHaveCount(0);
  await expect(guide.getByRole('radio', { name: /^Personal/ })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
