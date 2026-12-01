import { expect, test } from '@playwright/test';

const releaseRoutes = [
  '/',
  '/platform',
  '/investments',
  '/investments/ai-compute',
  '/investments/cloud-software',
  '/investments/digital-infrastructure',
  '/investments/energy-power',
  '/investments/global-innovation',
  '/capital',
  '/portfolio',
  '/allocation',
  '/treasury',
  '/payments',
  '/insights',
  '/security',
  '/learn',
  '/research',
  '/company',
  '/contact',
  '/trust',
  '/risk-disclosure',
] as const;

const personalSignInUrl = 'https://app.neptlium.com/auth/sign-in';
const personalSignUpUrl = 'https://app.neptlium.com/auth/sign-up';
const businessAppUrl = 'https://treasury.neptlium.com';

async function expectNoHorizontalOverflow(page: any) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  );
  expect(overflow, 'Horizontal page overflow detected').toBe(false);
}

async function expectNoApplicationRuntimeErrors(page: any, route: string) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on('console', (message: any) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('requestfailed', (request: any) => {
    failedRequests.push(`${request.url()} :: ${request.failure()?.errorText ?? 'request failed'}`);
  });

  const response = await page.goto(route, { waitUntil: 'networkidle' });
  expect(response).not.toBeNull();
  expect(response!.status()).toBeLessThan(400);
  expect(page.url()).not.toContain('/sso-api');
  await expect(page.locator('body')).toContainText(/neptlium/i);
  await expect(page.locator('h1')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
  expect(
    consoleErrors,
    `Console errors detected on ${route}:\n${consoleErrors.join('\n')}`,
  ).toEqual([]);
  expect(
    failedRequests,
    `Failed requests detected on ${route}:\n${failedRequests.join('\n')}`,
  ).toEqual([]);
}

test.describe('Neptlium unified marketing release', () => {
  for (const route of releaseRoutes) {
    test(`${route} renders successfully`, async ({ page }) => {
      await expectNoApplicationRuntimeErrors(page, route);
    });
  }

  test('/allocation exposes exactly one authored H1', async ({ page }) => {
    await page.goto('/allocation', { waitUntil: 'networkidle' });
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(/Shape how your capital is arranged\./);
  });

  test('Docs and Status Web routes hand off to their canonical products', async ({ page }) => {
    await page.goto('/docs');
    await expect(page).toHaveURL(/^https:\/\/docs\.neptlium\.com\/?$/);
    await page.goto('/status');
    await expect(page).toHaveURL(/^https:\/\/status\.neptlium\.com\/?$/);
  });

  test('desktop primary navigation exposes the unified product family', async ({
    page,
  }, testInfo) => {
    test.skip(
      !['desktop-1440', 'laptop-1280'].includes(testInfo.project.name),
      'Desktop navigation contract',
    );
    await page.goto('/', { waitUntil: 'networkidle' });
    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    for (const label of ['Solutions', 'Products', 'Platform', 'Resources', 'Company']) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await nav.getByRole('link', { name: 'Platform', exact: true }).focus();
    await nav.getByRole('link', { name: /^Institutional/ }).click();
    await expect(page).toHaveURL(/\/institutional\/?$/);
  });


  test('mobile navigation preserves both journeys and restores page state', async ({
    page,
  }, testInfo) => {
    test.skip(
      !['mobile-390', 'mobile-360'].includes(testInfo.project.name),
      'Mobile navigation contract',
    );
    await page.goto('/', { waitUntil: 'networkidle' });
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    await trigger.focus();
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Navigation' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Explore Products' })).toBeVisible();
    const solutions = dialog.getByRole('button', { name: 'Explore Solutions' });
    await solutions.click();
    await expect(dialog.getByRole('heading', { name: 'Solutions' })).toBeVisible();
    const back = dialog.getByRole('button', { name: /Back/ });
    await expect(back).toBeFocused();
    for (const label of ['Global Payments', 'Business Treasury', 'Financial Operations', 'Investment Solutions', 'Hedge Fund Solutions', 'Wealth Infrastructure', 'Tokenized Assets']) {
      await expect(dialog.getByRole('link', { name: new RegExp(label) })).toBeVisible();
    }
    await back.click();
    await expect(solutions).toBeFocused();
    await expect(dialog.getByRole('button', { name: 'Explore Products' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Open Capital', exact: false })).toHaveAttribute(
      'href',
      personalSignUpUrl,
    );
    await expect(dialog.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
      'href',
      'https://app.neptlium.com/auth/sign-in',
    );
    await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
    await expectNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  });

  test('solutions redirects and footer directory preserve public access', async ({ page }, testInfo) => {
    await page.goto('/solutions/allocation-workflows');
    await expect(page).toHaveURL(/\/allocation\/?$/);
    await page.goto('/solutions/governance-control');
    await expect(page).toHaveURL(/\/trust\/?$/);
    await page.goto('/products/infrastructure');
    await expect(page).toHaveURL(/\/infrastructure\/?$/);
    await page.goto('/treasury');
    await expect(page.locator('[class*="treasuryHero"]').first()).toHaveCSS('background-color', 'rgb(11, 12, 14)');
    await expect(page.getByRole('heading', { name: 'See treasury clearly.' })).toBeVisible();
    await page.goto('/solutions');
    await expect(page.getByRole('heading', { name: 'The operating principles behind our solutions.' })).toBeVisible();
    const index = page.getByRole('region', { name: 'Solution index' });
    for (const label of ['Global Payments', 'Business Treasury', 'Financial Operations', 'Investment Solutions', 'Hedge Fund Solutions', 'Wealth Infrastructure', 'Tokenized Assets']) {
      await expect(index.getByRole('link', { name: new RegExp(label) })).toBeVisible();
    }
    await expect(page.locator('main').getByRole('link', { name: 'Contact sales', exact: true })).toHaveAttribute('href', '/contact');
    const footer = page.getByRole('contentinfo', { name: 'Neptlium footer' });
    await expect(footer.getByRole('link', { name: 'Risk disclosures' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Accessibility' })).toBeVisible();
    if (['mobile-390', 'mobile-360'].includes(testInfo.project.name)) {
      await footer.locator('details').filter({ has: page.locator('summary', { hasText: 'Solutions' }) }).locator('summary').click();
      await expect(footer.getByRole('navigation', { name: 'Solutions' }).last().getByRole('link', { name: 'Global Payments' })).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);
  });

  test('homepage brand and journey CTAs remain canonical', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const main = page.locator('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('Connecting capital, commerce and opportunity.');
    await expect(main.getByRole('link', { name: 'Contact sales', exact: true })).toHaveAttribute('href', '/contact');
    await expect(main.getByRole('link', { name: 'Explore solutions', exact: true })).toHaveAttribute('href', '/solutions');
    const solutions = main.getByRole('region', { name: 'Start with the financial needs that matter.' });
    for (const [label, href] of [
      ['Global Payments', '/payments'],
      ['Business Treasury', '/treasury'],
      ['Financial Operations', '/solutions/treasury-coordination'],
      ['Investment Solutions', '/investments'],
      ['Hedge Fund Solutions', '/institutional'],
      ['Wealth Infrastructure', '/portfolio'],
      ['Tokenized Assets', '/infrastructure'],
    ]) {
      await expect(solutions.getByRole('link', { name: new RegExp(label) })).toHaveAttribute('href', href);
    }
    const products = main.getByRole('region', { name: 'One identity. Distinct financial experiences.' });
    await expect(products.getByRole('link', { name: /^Neptlium Capital/ })).toHaveAttribute('href', '/capital');
    await expect(products.getByRole('link', { name: /^Neptlium Treasury/ })).toHaveAttribute('href', '/treasury');
    await expect(products.getByRole('link', { name: 'Create a Capital account' })).toHaveAttribute('href', personalSignUpUrl);
    await expect(products.getByRole('link', { name: 'Sign in to Capital' })).toHaveAttribute('href', personalSignInUrl);
    await expectNoHorizontalOverflow(page);
  });

  test('legacy product identities redirect to canonical Capital and Treasury', async ({ page }) => {
    await page.goto('/personal');
    await expect(page).toHaveURL(/\/capital\/?$/);
    await page.goto('/business');
    await expect(page).toHaveURL(/\/treasury\/?$/);
  });

  test('about remains the intentional company alias', async ({ page }) => {
    const response = await page.goto('/about', { waitUntil: 'networkidle' });
    expect(response).not.toBeNull();
    expect(response!.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/company\/?$/);
  });

  test('legacy resources route resolves to canonical Insights', async ({ page }) => {
    await page.goto('/resources', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/insights\/?$/);
  });
});


test.describe('Web CSS visual baseline', () => {
  for (const route of ['/', '/capital', '/portfolio', '/investments', '/treasury', '/infrastructure'] as const) {
    test(`visual baseline: ${route}`, async ({ page }, testInfo) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toHaveCount(1);
      await expectNoHorizontalOverflow(page);
      const slug = route === '/' ? 'home' : route.slice(1);
      await page.screenshot({
        path: testInfo.outputPath(`css-baseline-${slug}-${testInfo.project.name}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    });
  }
});
