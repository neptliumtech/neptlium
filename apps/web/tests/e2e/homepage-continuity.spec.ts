import { expect, test, type Page } from '@playwright/test';

async function contrast(page: Page, foreground: string, background: string) {
  return page.evaluate(({ foreground, background }) => {
    const luminance = (value: string) => {
      const rgb = value.match(/[\d.]+/g)!.slice(0, 3).map(Number).map(v => {
        const c = v / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
    };
    const a = luminance(getComputedStyle(document.querySelector(foreground)!).color);
    const b = luminance(getComputedStyle(document.querySelector(background)!).backgroundColor);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }, { foreground, background });
}

for (const preference of ['light', 'dark', 'system'] as const) {
  test(`homepage preserves cinematic contrast and journeys in ${preference}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('neptlium-theme', value), preference);
    await page.goto('/', { waitUntil: 'networkidle' });
    const hero = page.locator('section[aria-labelledby="home-title"]');
    const header = page.locator('.site-header');
    await expect(page.locator('html')).toHaveAttribute('data-theme', preference === 'dark' ? 'dark' : 'light');
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('A clearer way forward in finance.');
    await expect(hero.getByRole('link', { name: 'About Neptlium' })).toHaveAttribute('href', '/company');
    await expect(hero.getByRole('link', { name: 'Explore solutions' })).toHaveAttribute('href', '/solutions');
    const productsSection = page.getByRole('region', { name: 'Different needs. One financial perspective.' });
    await expect(productsSection.getByRole('link', { name: 'Explore Capital' })).toHaveAttribute('href', '/capital');
    await expect(productsSection.getByRole('link', { name: 'Explore Treasury' })).toHaveAttribute('href', '/treasury');
    await expect(productsSection.getByRole('link', { name: 'Explore the direction' })).toHaveAttribute('href', '/institutional');
    await expect(productsSection).toContainText('Institutional · Planned');
    await expect(page.locator('section[aria-labelledby="solutions-title"] h3')).toHaveCount(3);
    expect(await contrast(page, '#home-title', '[data-sovereign-plane="obsidian"]')).toBeGreaterThan(7);
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    expect(await contrast(page, '[class*="hero"] [class*="lead"]', 'section[data-sovereign-plane="obsidian"]')).toBeGreaterThan(4.5);
    // The artwork chapters now own their own fixed editorial planes; compare
    // the title and body against the actual opaque copy-zone background.
    for (const plane of ['capital', 'platinum']) {
      const surface = `section[aria-labelledby="solutions-title"] article[data-sovereign-plane="${plane}"]`;
      expect(await contrast(page, `${surface} h3`, surface)).toBeGreaterThan(4.5);
      expect(await contrast(page, `${surface} [class*="storyCopy"] [class*="lead"]`, surface)).toBeGreaterThan(4.5);
    }

    const primary = hero.getByRole('link', { name: 'Explore solutions' });
    const secondary = hero.getByRole('link', { name: 'About Neptlium' });
    for (const action of [primary, secondary]) {
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await action.focus();
      await expect(action).toHaveCSS('outline-style', 'solid');
      await expect(action).toHaveCSS('outline-width', '2px');
    }
    if (testInfo.project.use.viewport!.width >= 980) {
      const nav = page.getByRole('navigation', { name: 'Primary navigation' });
      const company = nav.getByRole('link', { name: 'Company', exact: true });
      const solutions = nav.getByRole('link', { name: 'Solutions', exact: true });
      const a = (await company.boundingBox())!;
      const b = (await solutions.boundingBox())!;
      expect(a.x - b.x - b.width).toBeGreaterThanOrEqual(12);
      expect(await contrast(page, '.command-nav-group > a', '.site-header')).toBeGreaterThan(4.5);
      await solutions.focus();
      await expect(nav.getByRole('link', { name: /^Capital/ })).toBeVisible();
      await expect(nav.getByRole('link', { name: /^Treasury/ })).toBeVisible();
    } else {
      const trigger = page.getByRole('button', { name: 'Open navigation' });
      await trigger.click();
      await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
    }
    await page.mouse.click(2, 2);
    await page.evaluate(() => scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: testInfo.outputPath(`css-baseline-homepage-${preference}-${testInfo.project.name}.png`), animations: 'disabled' });
    await page.evaluate(() => scrollTo(0, 700));
    await expect(header).toHaveAttribute('data-scrolled', 'true');
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', preference === 'system' ? 'dark' : preference);
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    await page.getByRole('link', { name: 'Neptlium home' }).first().focus();
  });
}

 test('footer appearance control changes and persists the shared theme', async ({ page }) => {
  await page.goto('/');
  const appearance = page.getByLabel('Appearance');
  await appearance.selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await appearance.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await appearance.selectOption('system');
  await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
});

test('approved editorial planes survive appearance changes and Geist is loaded', async ({ page }) => {
  const planes = [
    ['/', 'obsidian', 'rgb(16, 18, 20)'],
    ['/capital', 'capital', 'rgb(0, 92, 87)'],
    ['/treasury', 'platinum', 'rgb(231, 234, 237)'],
    ['/institutional', 'institutional', 'rgb(0, 43, 41)'],
    ['/company', 'paper', 'rgb(255, 255, 255)'],
  ] as const;
  for (const preference of ['light', 'dark']) {
    await page.goto('/');
    await page.evaluate(value => localStorage.setItem('neptlium-theme', value), preference);
    for (const [route, plane, color] of planes) {
      await page.goto(route);
      const hero = page.locator(`section[data-sovereign-plane="${plane}"]`).first();
      await expect(hero).toHaveCSS('background-color', color);
      await expect(page.locator('footer')).toHaveCSS('background-color', 'rgb(16, 18, 20)');
      await expect(page.locator('h1').first()).toHaveCSS('font-weight', '600');
      expect(await page.evaluate(async () => {
        await document.fonts.ready;
        return (await document.fonts.load('600 24px "Neptlium Geist"')).some(font => font.status === 'loaded');
      })).toBe(true);
    }
  }
});

test('mobile-first direct audience paths and protected content at narrow phone widths', async ({ page }, info) => {
  if (info.project.use.viewport!.width > 400) test.skip();
  await page.setViewportSize({ width: info.project.use.viewport!.width, height: 800 });
  await page.goto('/');
  const entry = page.getByRole('navigation', { name: 'Find your Neptlium experience' });
  const paths = [['Individuals', '/capital'], ['Businesses', '/treasury'], ['Institutions', '/institutional']] as const;
  for (const [name, href] of paths) {
    const link = entry.getByRole('link', { name: new RegExp(name) });
    await expect(link).toHaveAttribute('href', href);
    const bounds = await link.boundingBox();
    expect(bounds!.height).toBeGreaterThanOrEqual(44);
    expect(bounds!.width).toBeLessThanOrEqual(info.project.use.viewport!.width);
  }
  await expect(entry).toContainText('Planned direction and inquiries');
  const primary = page.locator('section[aria-labelledby="home-title"]').getByRole('link', { name: 'Explore solutions' });
  const box = await primary.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(800);
  for (const route of ['/capital', '/treasury', '/investments', '/pricing']) {
    await page.goto(route);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
  }
  await expect(page.getByRole('heading', { name: 'Memberships, offers and concessions' })).toBeVisible();
  await expect(page.getByText('No public membership price, introductory discount, cashback or promotional reward is offered on this page.', { exact: false })).toBeVisible();
});
