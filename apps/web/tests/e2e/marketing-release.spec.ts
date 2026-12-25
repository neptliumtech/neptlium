import { expect, test } from '@playwright/test';
import { ROUTE_POLICY } from '../../lib/content/public-architecture';

const releaseRoutes = [
  '/',
  '/platform',
  '/pricing',
  '/products',
  '/products/performance',
  '/products/capital-universe',
  '/intelligence',
  '/infrastructure',
  '/company/leadership',
  '/company/brand',
  '/solutions/capital-visibility',
  '/solutions/treasury-coordination',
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
  '/solutions',
  '/institutional',
  '/security',
  '/learn',
  '/research',
  '/company',
  '/contact',
  '/trust',
  '/risk-disclosure',
] as const;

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
  const title = await page.title();
  expect(title.match(/\bNeptlium\b/gi) ?? [], `Expected one brand occurrence in title: ${route}`).toHaveLength(1);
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
    await expect(h1).toHaveText(/Give your capital a clearer purpose\./);
  });

  test('pricing uses its own canonical social URL and stays out of the sitemap', async ({ page, request }) => {
    await page.goto('/pricing');
    const canonical = 'https://neptlium.com/pricing';
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc));
    expect(locations.length).toBeGreaterThan(0);
    for (const location of locations) expect(location.origin).toBe('https://neptlium.com');
    const pathnames = locations.map(location => location.pathname.replace(/\/+$/, '') || '/');
    expect(pathnames).not.toContain('/pricing');
  });

  test('public route policy and framing restrictions reach the rendered server', async ({ page }) => {
    for (const route of ['/products', '/products/performance', '/products/capital-universe']) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
      expect(response!.headers()['x-frame-options']).toBe('DENY');
      const directives = response!.headers()['content-security-policy'].split(';').map(value => value.trim());
      expect(directives).toEqual(expect.arrayContaining(["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'"]));
    }
  });

  for (const [route, policy] of Object.entries(ROUTE_POLICY)) {
    if (policy !== 'public-supporting-noindex') continue;
    test(`${route} renders an effective noindex directive`, async ({ page }) => {
      const response = await page.goto(route);
      expect(response?.status(), route).toBe(200);
      await expect(page.locator('meta[name="robots"]'), route).toHaveAttribute(
        'content',
        /(?:^|,\s*)noindex(?:\s*,|$)/i,
      );
    });
  }

  test('legacy marketing routes return their canonical redirect before following it', async ({ request }) => {
    for (const [route, destination] of [
      ['/about', '/company'],
      ['/performance', '/products/performance'],
      ['/capital-universe', '/products/capital-universe'],
    ]) {
      const response = await request.get(route, { maxRedirects: 0 });
      expect(response.status(), route).toBe(308);
      expect(new URL(response.headers().location, response.url()).href, route).toBe(
        new URL(destination, response.url()).href,
      );
    }
  });

  test('Docs and Status Web routes hand off to their canonical products', async ({ request }) => {
    for (const service of ['docs', 'status']) {
      const response = await request.get(`/${service}`, { maxRedirects: 0 });
      expect(response.status()).toBe(308);
      expect(new URL(response.headers().location).href).toBe(`https://${service}.neptlium.com/`);
    }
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
    for (const label of ['Solutions', 'Company']) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    for (const label of ['Products', 'Platform', 'Insights']) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toHaveCount(0);
    }
    await nav.getByRole('link', { name: 'Solutions', exact: true }).focus();
    for (const label of ['Capital', 'Treasury', 'Institutional']) {
      await expect(nav.getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
    }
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
    await expect(dialog.getByRole('button', { name: 'Explore Company' })).toBeVisible();
    const solutions = dialog.getByRole('button', { name: 'Explore Solutions' });
    await solutions.click();
    await expect(dialog.getByRole('heading', { name: 'Solutions' })).toBeVisible();
    const back = dialog.getByRole('button', { name: /Back/ });
    await expect(back).toBeFocused();
    const solutionLinks = dialog.locator('.mobile-nav-detail-links');
    for (const label of ['Capital', 'Treasury', 'Institutional']) {
      await expect(solutionLinks.getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
    }
    await back.click();
    await expect(solutions).toBeFocused();
    await dialog.getByRole('button', { name: 'Explore Company' }).click();
    await expect(dialog.getByRole('link', { name: /^Trust and responsibility/ })).toBeVisible();
    await back.click();
    await expect(dialog.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact');
    await expect(dialog.getByRole('link', { name: 'Treasury access' })).toHaveAttribute('href', businessAppUrl);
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

  test('solutions redirects and footer directory preserve public access', async ({ page }) => {
    await page.goto('/solutions/allocation-workflows');
    await expect(page).toHaveURL(/\/allocation\/?$/);
    await page.goto('/solutions/governance-control');
    await expect(page).toHaveURL(/\/trust\/?$/);
    await page.goto('/products/infrastructure');
    await expect(page).toHaveURL(/\/infrastructure\/?$/);
    await page.goto('/treasury');
    await expect(page.getByRole('heading', { name: 'Bring business finances into focus.' })).toBeVisible();
    await page.goto('/solutions');
    await expect(page.getByRole('heading', { name: 'Financial solutions for real objectives.' })).toBeVisible();
    const index = page.getByRole('region', { name: 'Financial solutions for real objectives.' });
    for (const label of ['Neptlium Capital', 'Neptlium Treasury', 'Neptlium Institutional']) {
      await expect(index.getByRole('heading', { name: label })).toBeVisible();
    }
    await expect(index.getByRole('link', { name: 'Explore the direction' })).toHaveAttribute('href', '/institutional');
    await expect(page.locator('main').getByRole('link', { name: 'Contact us', exact: true })).toHaveAttribute('href', '/contact');
    const footer = page.getByRole('contentinfo', { name: 'Neptlium footer' });
    await expect(footer.getByRole('link', { name: 'Risk disclosures' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Accessibility' })).toBeVisible();
    // Every viewport shows the full directory; phones no longer hide it behind collapsed accordions.
    for (const [group, link] of [['Solutions', 'Capital'], ['Capital', 'Portfolio'], ['Treasury', 'Payments'], ['Company', 'Press'], ['Resources', 'Learn']]) {
      await expect(footer.getByRole('navigation', { name: group, exact: true }).getByRole('link', { name: link, exact: true })).toBeVisible();
    }
    await expectNoHorizontalOverflow(page);
  });

  test('homepage brand and journey CTAs remain canonical', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    const main = page.locator('main');
    await expect(main.getByRole('heading', { level: 1 })).toHaveText('A clearer way forward in finance.');
    await expect(main.getByRole('link', { name: 'Contact us', exact: true })).toHaveAttribute('href', '/contact');
    await expect(main.getByRole('link', { name: 'Explore solutions', exact: true })).toHaveAttribute('href', '/solutions');
    const solutions = main.getByRole('region', { name: 'Different needs. One financial perspective.' });
    await expect(solutions.getByRole('heading', { level: 3 })).toHaveCount(3);
    for (const [label, href] of [['Explore Capital','/capital'],['Explore Treasury','/treasury'],['Explore the direction','/institutional']]) {
      await expect(solutions.getByRole('link', { name: label })).toHaveAttribute('href', href);
    }
    await expect(solutions).toContainText('Institutional · Planned');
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
