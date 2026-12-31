import { expect, test, type Page } from '@playwright/test';
import { ROUTE_POLICY } from '../../lib/content/public-architecture';
import { publishedProfiles } from '../../lib/content/leadership';

// Derive coverage from the public route authority, not a hand-maintained sample.
// Published leadership entries are also represented in the sitemap.
const releaseRoutes = [
  ...Object.entries(ROUTE_POLICY)
    .filter(([, classification]) =>
      classification === 'canonical-indexable' || classification === 'public-supporting-noindex',
    )
    .map(([route]) => route),
  ...publishedProfiles.map(({ slug }) => `/company/leadership/${slug}`),
];


const businessAppUrl = 'https://treasury.neptlium.com';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  );
  expect(overflow, 'Horizontal page overflow detected').toBe(false);
}

async function expectNoApplicationRuntimeErrors(page: Page, route: string) {
  const consoleErrors: string[] = [];
  const runtimeErrors: string[] = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  const failedRequests: string[] = [];
  page.on('console', (message: any) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('requestfailed', (request: any) => {
    failedRequests.push(`${request.url()} :: ${request.failure()?.errorText ?? 'request failed'}`);
  });

  const response = await page.goto(route, { waitUntil: 'networkidle' });
  expect(response).not.toBeNull();
  expect(response!.status()).toBe(200);
  expect(new URL(page.url()).pathname.replace(/\/$/, '') || '/').toBe(route);
  expect(page.url()).not.toContain('/sso-api');
  await expect(page.locator('body')).toContainText(/neptlium/i);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('main')).toHaveCount(1);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(new URL(canonical ?? '', 'https://neptlium.com').href).toBe(new URL(route, 'https://neptlium.com').href);
  expect(canonical).toBeTruthy();
  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute('content', ROUTE_POLICY[route] === 'public-supporting-noindex' ? /\bnoindex\b/ : /(?:^|,\s*)index(?:,|$)/);
  await expect(page.locator('html')).toHaveAttribute('lang', /^en(?:-|$)/);
  await expect(page).toHaveTitle(/\S/);
  const imageIssues = await page.evaluate(() => Array.from(document.images).flatMap(img => {
    const issues: string[] = [];
    const source = img.getAttribute('src') ?? '(missing src)';
    if (!img.hasAttribute('alt')) issues.push('Missing alternative text: ' + source);
    if (img.complete && img.currentSrc && img.naturalWidth === 0) issues.push('Failed image: ' + source);
    return issues;
  }));
  expect(imageIssues, 'Image accessibility and loaded asset integrity on ' + route).toEqual([]);
  await expectNoHorizontalOverflow(page);
  expect(runtimeErrors, `Unhandled browser errors on ${route}`).toEqual([]);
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
    test(`${route} renders successfully`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
      await page.addInitScript(() => localStorage.setItem('neptlium-theme', 'light'));
      await expectNoApplicationRuntimeErrors(page, route);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      // Browser-computed accessible names, not innerText: icon-only controls may be correctly labeled.
      await expect(page.getByRole('link', { name: /^\s*$/ }), 'Unnamed exposed links on ' + route).toHaveCount(0);
      await expect(page.getByRole('button', { name: /^\s*$/ }), 'Unnamed exposed buttons on ' + route).toHaveCount(0);
      // Static source scans cannot see generated links, conditional CTA destinations or DOM fragments.
      // Audit the rendered document against the existing public route authority without following
      // external destinations or invoking any account or financial action.
      const linkInventory = await page.evaluate(() => {
        const origin = window.location.origin;
        const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
        return Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]')).map(anchor => {
          const href = anchor.getAttribute('href') ?? '';
          const url = new URL(anchor.href, window.location.href);
          const local = url.origin === origin || url.hostname === 'neptlium.com' || url.hostname === 'www.neptlium.com';
          const pathname = url.pathname.replace(/\/$/, '') || '/';
          const fragment = url.hash.slice(1);
          const sameDocument = local && pathname === currentPath;
          let fragmentExists = true;
          if (sameDocument && fragment) {
            try {
              fragmentExists = document.getElementById(decodeURIComponent(fragment)) !== null;
            } catch {
              fragmentExists = false;
            }
          }
          return { href, pathname, local, protocol: url.protocol, download: anchor.hasAttribute('download'), fragmentExists };
        });
      });
      const permittedRoutes = new Set([...Object.keys(ROUTE_POLICY).filter(path => ROUTE_POLICY[path] !== 'dead-obsolete'), ...releaseRoutes]);
      const candidateDownloads = new Set(["horizontal-light","horizontal-dark","stacked-light","stacked-dark","app-icon","horizontal-mono-dark","horizontal-mono-light","stacked-mono-dark","stacked-mono-light","mark-ink","mark-petroleum","mark-platinum","mark-white","wordmark","wordmark-white"].map(name => '/brand/keystone-candidate/'+name+'.svg'));
      for (const name of ["horizontal-light","horizontal-dark","mark-light","mark-dark","wordmark-light","wordmark-dark","mark-mono-light","mark-mono-dark","app-icon","favicon"]) candidateDownloads.add('/brand/sovereign-flow-candidate/'+name+'.svg');
      for (const link of linkInventory.filter(link => link.local && link.download && candidateDownloads.has(link.pathname))) {
        const asset = await page.request.get(link.pathname);
        expect(asset.status(), 'Candidate download '+link.pathname).toBe(200);
        expect(asset.headers()['content-type']).toContain('image/svg+xml');
        expect(await asset.text()).toContain('<svg');
      }
      const linkIssues = linkInventory.flatMap(link => {
        if (!link.href.trim() || link.href === '#') return ['Empty or placeholder destination: ' + link.href];
        if (!['https:', 'http:', 'mailto:', 'tel:'].includes(link.protocol)) return ['Unexpected link protocol: ' + link.protocol];
        if (!link.local) return [];
        if (link.download && /^\/brand\/neptlium-[a-z0-9-]+\.(svg|png)$/.test(link.pathname)) return [];
        if (link.download && candidateDownloads.has(link.pathname)) return [];
        if (!permittedRoutes.has(link.pathname)) return ['Unregistered or obsolete destination: ' + link.href];
        if (!link.fragmentExists) return ['Missing same-page fragment: ' + link.href];
        return [];
      });
      await testInfo.attach('route-link-inventory', { body: JSON.stringify({ route, viewport: testInfo.project.name, links: linkInventory, issues: linkIssues }), contentType: 'application/json' });
      expect(linkIssues, 'Rendered navigation integrity on ' + route).toEqual([]);
      // Attach a browser-derived semantic inventory for independent human review.
      // This is not an automated WCAG conformance result.
      const semanticTree = await page.locator('body').ariaSnapshot();
      await testInfo.attach('route-accessibility-tree', { body: semanticTree, contentType: 'text/plain' });
      // Collect observations in the existing isolated browser run, not field CWV or benchmark scores.
      const navigationTiming = await page.evaluate(() => {
        const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        return entry ? { responseStartMs: entry.responseStart, domContentLoadedMs: entry.domContentLoadedEventEnd, loadMs: entry.loadEventEnd, documentTransferBytes: entry.transferSize } : null;
      });
      await testInfo.attach("route-navigation-timing", { body: JSON.stringify({ route, viewport: testInfo.project.name, timing: navigationTiming }), contentType: "application/json" });
      if (['desktop-1440', 'mobile-390'].includes(testInfo.project.name)) {
        const slug = route === '/' ? 'home' : route.slice(1).replaceAll('/', '--');
        await page.screenshot({
          path: testInfo.outputPath(`css-baseline-route-${slug}-${testInfo.project.name}.png`),
          fullPage: true,
          animations: 'disabled',
        });
      }
      // Measurements support human density review; they are not benchmark scores.
      const layoutEvidence = await page.evaluate(() => {
        const measure = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          return { width: Math.round(rect.width), height: Math.round(rect.height) };
        };
        return {
          viewport: { width: innerWidth, height: innerHeight },
          documentHeight: document.documentElement.scrollHeight,
          masthead: measure('.site-header'),
          main: measure('main'),
          footer: measure('footer'),
          headingCount: document.querySelectorAll('main h2').length,
          fontStatus: document.fonts.status,
        };
      });
      await testInfo.attach('route-layout-evidence', { body: JSON.stringify({ route, project: testInfo.project.name, ...layoutEvidence }), contentType: 'application/json' });
      // Exercise the actual keyboard journey on every registered public content route.
      const skip = page.getByRole('link', { name: 'Skip to content', exact: true });
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.locator('main#main-content')).toBeFocused();
      // The default route audit above runs in explicit light mode. Capture the actual
      // user-selected dark appearance as well, without changing the site or its theme contract.
      if (['desktop-1440', 'mobile-390'].includes(testInfo.project.name)) {
        await page.getByLabel('Appearance').selectOption('dark');
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await expectNoHorizontalOverflow(page);
        await expect(page.locator('h1')).toBeVisible();
        await expect(page.getByRole('link', { name: /^\s*$/ })).toHaveCount(0);
        await expect(page.getByRole('button', { name: /^\s*$/ })).toHaveCount(0);
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        const slug = route === '/' ? 'home' : route.slice(1).replaceAll('/', '--');
        await page.screenshot({
          path: testInfo.outputPath(`css-baseline-route-${slug}-dark-${testInfo.project.name}.png`),
          fullPage: true,
          animations: 'disabled',
        });
        const darkSemanticTree = await page.locator('body').ariaSnapshot();
        await testInfo.attach('route-dark-accessibility-tree', { body: darkSemanticTree, contentType: 'text/plain' });
      }
    });
  }

  test('/allocation exposes exactly one authored H1', async ({ page }) => {
    await page.goto('/allocation', { waitUntil: 'networkidle' });
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(/Give your capital a clearer purpose\./);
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
    const disclosure = nav.getByRole('button', { name: 'Open Solutions menu' });
    await nav.getByRole('link', { name: /^Institutional/ }).focus();
    await page.keyboard.press('Escape');
    await expect(disclosure).toBeFocused();
    await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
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
    const masthead = page.locator('.site-header');
    const acquisition = masthead.getByRole('link', { name: 'Get started', exact: true }).filter({ visible: true });
    await expect(acquisition).toBeVisible();
    await expect(acquisition).toHaveAttribute('href', 'https://app.neptlium.com/auth/sign-up');
    for (const control of [trigger, acquisition]) {
      const bounds = await control.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.width).toBeGreaterThanOrEqual(44);
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(testInfo.project.use.viewport!.width);
    }
    await trigger.focus();
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Navigation' });
    await expect(dialog).toBeVisible();
    const close = dialog.getByRole('button', { name: 'Close navigation' });
    await expect(close).toBeFocused();
    const firstControl = dialog.getByRole('link', { name: 'Neptlium home' });
    const lastControl = dialog.getByRole('link', { name: 'Contact us' });
    await firstControl.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(lastControl).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(firstControl).toBeFocused();
    const audience = dialog.getByRole('group', { name: 'Choose your financial journey' });
    await expect(audience.getByRole('link', { name: 'Personal', exact: true })).toHaveAttribute('href', '/personal');
    await expect(audience.getByRole('link', { name: 'Business', exact: true })).toHaveAttribute('href', '/business');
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

  test('Personal and Business discovery retain distinct public destinations', async ({ page }) => {
    await page.goto('/personal');
    await expect(page).toHaveURL(/\/personal\/?$/);
    await page.goto('/business');
    await expect(page).toHaveURL(/\/business\/?$/);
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
