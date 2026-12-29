import { expect, test } from '@playwright/test';
import { SITE } from '../../lib/content/site';

test('Capital, Treasury and Institutional preserve their own conversion and availability journeys', async ({ page }) => {
  const cases = [
    { route: '/capital', href: SITE.personalSignUpUrl, secondary: SITE.personalSignInUrl, question: 'Does opening an account mean I can invest immediately?' },
    { route: '/treasury', href: '/contact#treasury', secondary: SITE.businessAppUrl, question: 'Can every business make payments immediately?' },
    { route: '/institutional', href: '/contact#institutional', secondary: '/trust', question: 'Is Institutional available today?' },
  ];
  for (const item of cases) {
    await page.goto(item.route);
    const hero = page.locator('[aria-labelledby="journey-title"]');
    const closing = page.locator('[aria-labelledby="journey-close"]');
    for (const section of [hero, closing]) {
      await expect(section.locator(`a[href="${item.href}"]`)).toBeVisible();
      await expect(section.locator(`a[href="${item.secondary}"]`)).toBeVisible();
    }
    await expect(hero.getByRole('link', { name: 'Access requirements and terms' })).toHaveAttribute('href', '#journey-availability');
    await hero.getByRole('link', { name: 'Access requirements and terms' }).click();
    await expect(page.locator('#journey-availability')).toBeVisible();
    const question = page.locator('summary').filter({ hasText: item.question });
    await question.click();
    await expect(question.locator('..')).toHaveAttribute('open', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
  }
});

test('contact destination topics have distinct email drafts and no false submission', async ({ page }) => {
  await page.goto('/contact#treasury');
  const topics = page.getByRole('navigation', { name: 'Inquiry topics' });
  await expect(topics.getByRole('link')).toHaveCount(6);
  for (const id of ['capital', 'treasury', 'institutional', 'support', 'partnerships', 'media']) {
    await expect(topics.locator(`#${id} a`)).toHaveAttribute('href', /^mailto:support@neptlium\.com\?subject=.+/);
  }
  await expect(page.getByText('Each link opens a draft', { exact: false })).toBeVisible();
});

test('learning guides link to real chapters and onward solution pages', async ({ page }) => {
  await page.goto('/learn');
  const library = page.getByRole('navigation', { name: 'Learning guides' });
  await expect(library.getByRole('link')).toHaveCount(3);
  for (const id of ['investing', 'portfolio', 'business-finances']) {
    await expect(library.locator(`a[href="#${id}"]`)).toBeVisible();
    await expect(page.locator(`section#${id}`)).toBeVisible();
  }
});
