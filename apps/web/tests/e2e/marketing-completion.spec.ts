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
      await expect(section.locator('a').first()).toHaveAttribute('href', item.href);
      await expect(section.locator('a').last()).toHaveAttribute('href', item.secondary);
    }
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
  await expect(library.getByRole('link')).toHaveCount(4);
  for (const id of ['investing', 'portfolio', 'stablecoins', 'business-finances']) {
    await expect(library.locator(`a[href="#${id}"]`)).toBeVisible();
    await expect(page.locator(`section#${id}`)).toBeVisible();
  }
});

test('Institutional distinguishes professional audiences without offering onboarding or execution', async ({ page }) => {
  await page.goto('/institutional');
  const audiences = page.getByRole('region', { name: 'Different organizations, different responsibilities.' });
  await expect(audiences.getByRole('article')).toHaveCount(3);
  for (const audience of ['Funds', 'Family offices', 'Asset managers']) {
    const article = audiences.getByRole('article').filter({ has: page.getByRole('heading', { name: audience, exact: true }) });
    await expect(article).toHaveCount(1);
    await expect(article.getByRole('listitem')).toHaveCount(3);
  }
  await expect(audiences).toContainText('not available institutional products or services');
  await expect(audiences.locator('form, input, button, a')).toHaveCount(0);
  await expect(page.locator('[aria-labelledby="journey-close"] a').first()).toHaveAttribute('href', '/contact#institutional');
});

 test('investment search filters research, handles no results and restores the catalog', async ({ page }) => {
  await page.goto('/investments');
  const catalog = page.locator('#collections');
  const search = catalog.getByRole('searchbox', { name: 'Search research themes' });
  const cards = catalog.locator('a[href^="/investments/"]');
  const total = await cards.count();
  expect(total).toBeGreaterThan(1);
  const title = await cards.first().getByRole('heading').innerText();
  const href = await cards.first().getAttribute('href');
  await search.fill(title);
  await expect(catalog.locator('a[href="' + href + '"]')).toBeVisible();
  await search.fill('zz-no-matching-theme-zz');
  await expect(cards).toHaveCount(0);
  await expect(catalog.getByRole('status')).toHaveText('0 collections');
  await expect(catalog.getByText('No matching research themes. Try another search.')).toBeVisible();
  await search.fill('');
  await expect(cards).toHaveCount(total);
  await expect(catalog.getByRole('status')).toHaveText(total + ' collections');
});

test('Treasury readiness guidance distinguishes authorization from settlement', async ({ page }) => {
  await page.goto('/treasury');
  const readiness = page.locator('summary').filter({ hasText: 'How should a business prepare for Treasury access?' });
  await readiness.click();
  await expect(readiness.locator('..')).toContainText('authorized representatives');
  const settlement = page.locator('summary').filter({ hasText: 'How are payment requests different from settled payments?' });
  await settlement.click();
  await expect(settlement.locator('..')).toContainText('confirmed settlement are distinct states');
});
