import { expect, test } from '@playwright/test';

test('audience selection gives truthful next steps without submitting data', async ({ page }) => {
  await page.goto('/solutions');
  const guide = page.getByRole('region', { name: 'Choose the experience that fits your needs.' });
  await expect(guide.getByRole('heading', { name: 'Choose a financial context' })).toBeVisible();
  // Literal role-name matchers prevent tuple values containing URLs from reaching
  // a dynamic RegExp constructor. Preserve exact destination assertions below.
  const cases = [
    { audience: 'Personal', radio: /^Personal\b/, explore: '/personal', action: 'Continue to personal account access', destination: 'https://app.neptlium.com/auth/sign-up' },
    { audience: 'Business', radio: /^Business\b/, explore: '/business', action: 'Continue to business account access', destination: 'https://treasury.neptlium.com' },
    { audience: 'Institutional', radio: /^Institutional\b/, explore: '/institutional', action: 'Discuss institutional requirements', destination: '/contact#institutional' },
  ] as const;
  for (const { audience, radio, explore, action, destination } of cases) {
    await guide.getByRole('radio', { name: radio }).check();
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


test('institutional acquisition reaches the intended inquiry without submitting information', async ({ page }) => {
  await page.goto('/solutions');
  const guide = page.getByRole('region', { name: 'Choose the experience that fits your needs.' });
  await guide.getByRole('radio', { name: /^Personal/ }).focus();
  await page.keyboard.press('Space');
  await expect(guide.getByRole('heading', { name: 'Personal next steps' })).toBeVisible();
  await expect(guide.getByRole('link', { name: 'Ask about Personal' })).toHaveAttribute('href', '/contact#capital');
  await page.keyboard.press('ArrowRight');
  await expect(guide.getByRole('heading', { name: 'Business next steps' })).toBeVisible();
  await expect(guide.getByRole('link', { name: 'Ask about Business' })).toHaveAttribute('href', '/contact#treasury');
  await page.keyboard.press('ArrowRight');
  await expect(guide.getByRole('heading', { name: 'Institutional next steps' })).toBeVisible();
  await guide.getByRole('link', { name: 'Discuss institutional requirements' }).click();
  await expect(page).toHaveURL(/\/contact#institutional$/);
  const topic = page.locator('#institutional');
  await expect(topic).toBeVisible();
  await expect(topic.getByRole('link', { name: 'Email about Institutional' })).toHaveAttribute('href', /^mailto:/);
  await expect(page.locator('form')).toHaveCount(0);
});
