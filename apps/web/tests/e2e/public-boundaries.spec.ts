import { expect, test } from '@playwright/test';
import { INDEXABLE_ROUTES, ROUTE_POLICY } from '../../lib/content/public-architecture';
import { publishedProfiles } from '../../lib/content/leadership';

const editorialRoutes = [...new Set([
  ...INDEXABLE_ROUTES,
  ...Object.entries(ROUTE_POLICY).filter(([, policy]) => policy === 'public-supporting-noindex').map(([route]) => route),
  ...publishedProfiles.map(({ slug }) => '/company/leadership/' + slug),
])];

const publicAccountRoutes = [
  '/auth/access-denied',
  '/auth/create-account',
  '/auth/forgot-password',
  '/auth/loading',
  '/auth/reset-password',
  '/auth/session-expired',
  '/auth/sign-in',
  '/auth/verify-email',
  '/maintenance',
] as const;

for (const route of publicAccountRoutes) {
  test(`${route} retains one main landmark and delegates account access`, async ({ page }, testInfo) => {
    const response = await page.goto(route, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    const main = page.getByRole('main');
    await expect(main).toHaveCount(1);
    await expect(main).toHaveAttribute('id', 'main-content');
    await expect(main.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(main.locator('input[type="password"]')).toHaveCount(0);
    await expect(main.locator('form')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    if (['desktop-1440', 'mobile-390'].includes(testInfo.project.name)) {
      await page.screenshot({
        path: testInfo.outputPath('css-baseline-account-' + route.slice(1).replaceAll('/', '-') + '.png'),
        fullPage: true, animations: 'disabled',
      });
    }
    // Inspect the destination; do not create sessions in another application.
    for (const link of await main.locator('a[href^="https://app.neptlium.com"]').all()) {
      expect(new URL((await link.getAttribute('href'))!).origin).toBe('https://app.neptlium.com');
    }
  });
}

for (const preference of ['light', 'dark', 'system'] as const) {
  for (const route of editorialRoutes) {
    test(`${route} respects ${preference} appearance without overflow`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
      await page.addInitScript((value) => {
        window.localStorage.setItem('neptlium-theme', value);
      }, preference);
      const runtimeErrors: string[] = [];
      page.on('pageerror', error => runtimeErrors.push(error.message));
      const response = await page.goto(route, { waitUntil: 'networkidle' });
      expect(response?.status()).toBe(200);
      const root = page.locator('html');
      await expect(root).toHaveAttribute('data-theme-preference', preference);
      const initialTheme = preference === 'dark' ? 'dark' : 'light';
      await expect(root).toHaveAttribute('data-theme', initialTheme);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('banner')).toBeVisible();
      expect(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
      )).toBe(true);

      // OS changes affect System; explicit preferences must remain authoritative.
      await page.emulateMedia({ colorScheme: 'dark' });
      await expect(root).toHaveAttribute('data-theme', preference === 'system' ? 'dark' : initialTheme);
      if (preference === 'system') {
        await page.emulateMedia({ colorScheme: 'light' });
        await expect(root).toHaveAttribute('data-theme', 'light');
      }
      if (ROUTE_POLICY[route] === 'public-supporting-noindex') {
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      }
      expect(runtimeErrors, `Uncaught errors on ${route}`).toEqual([]);
      // Capture the actual initial appearance, including System after its round trip.
      if (route === '/' || route === '/infrastructure' ||
          (preference !== 'system' && ['desktop-1440', 'mobile-390'].includes(testInfo.project.name))) {
        const observation = await page.evaluate(() => {
          const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
          return {
            title: document.title,
            canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? null,
            description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? null,
            viewport: { width: innerWidth, height: innerHeight },
            domContentLoadedMs: navigation?.domContentLoadedEventEnd ?? null,
            loadMs: navigation?.loadEventEnd ?? null,
            transferBytes: navigation?.transferSize ?? null,
            imageCount: document.images.length,
            missingAlt: Array.from(document.images).filter(img => !img.hasAttribute('alt')).length,
          };
        });
        await testInfo.attach('route-observation', { body: JSON.stringify({ route, preference, ...observation }), contentType: 'application/json' });
        await page.screenshot({
          path: testInfo.outputPath(`css-baseline-appearance-${route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')}-${preference}-${testInfo.project.name}.png`),
          fullPage: true,
          animations: 'disabled',
        });
      }
    });
  }
}
