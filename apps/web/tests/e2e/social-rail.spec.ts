import { expect, test } from '@playwright/test';
import { FOOTER_SOCIAL_LINKS } from '../../lib/content/site';

test('social rail exposes configured destinations with accessible names', async ({ page }) => {
  await page.goto('/');
  const rail = page.getByRole('navigation', { name: 'Social media' });
  await expect(rail.getByRole('link')).toHaveCount(FOOTER_SOCIAL_LINKS.length);
  for (const profile of FOOTER_SOCIAL_LINKS) {
    const link = rail.getByRole('link', { name: profile.label, exact: true });
    await expect(link).toHaveAttribute('href', profile.href);
    await expect(link.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    const bounds = await link.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(36);
    expect(bounds?.height).toBeGreaterThanOrEqual(36);
  }
});
