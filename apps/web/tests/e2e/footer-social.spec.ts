import { expect, test } from '@playwright/test';
import { SOCIAL_PROFILES } from '../../lib/content/site';

test('footer exposes all official social profiles without overflow', async ({ page }) => {
  await page.goto('/');
  const social = page.getByRole('navigation', { name: 'Social media' });
  await expect(social.getByRole('link')).toHaveCount(SOCIAL_PROFILES.length);
  for (const { label, href } of SOCIAL_PROFILES) {
    const link = social.getByRole('link', { name: label, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', href);
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  const schema = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(schema!).sameAs).toEqual(SOCIAL_PROFILES.map(({ href }) => href));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
