import { expect, test } from '@playwright/test';
import { FOOTER_SOCIAL_LINKS, SOCIAL_PROFILES } from '../../lib/content/site';

test('footer exposes all official social profiles without overflow', async ({ page }) => {
  await page.goto('/');
  const social = page.getByRole('navigation', { name: 'Social media' });
  await expect(social.getByRole('link')).toHaveCount(FOOTER_SOCIAL_LINKS.length);
  for (const { label, href } of FOOTER_SOCIAL_LINKS) {
    const link = social.getByRole('link', { name: label, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', href);
    await expect(link.locator('svg[aria-hidden="true"] path')).toHaveCount(1);
    await expect(link.locator('svg')).toBeVisible();
    const bounds = await link.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
  }
  const schema = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(schema!).sameAs).toEqual(SOCIAL_PROFILES.map(({ href }) => href));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
});
