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
    expect(await contrast(page, 'section[aria-labelledby="solutions-title"] h3', '#main-content > div')).toBeGreaterThan(4.5);
    expect(await contrast(page, 'section[aria-labelledby="solutions-title"] [class*="storyCopy"] p', '#main-content > div')).toBeGreaterThan(4.5);

    const primary = hero.getByRole('link', { name: 'Explore solutions' });
    const secondary = hero.getByRole('link', { name: 'About Neptlium' });
    for (const action of [primary, secondary]) {
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await action.focus();
      await expect(action).toHaveCSS('outline-style', 'solid');
      await expect(action).toHaveCSS('outline-width', '2px');
    }
    // The visual direction stylesheet switches to the disclosure at 68rem.
    const compact = testInfo.project.use.viewport!.width <= 68 * 16;
    await expect(page.getByRole('button', { name: 'Open navigation' })).toHaveCount(compact ? 1 : 0);
    if (!compact) {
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
      const dialog = page.getByRole('dialog', { name: 'Navigation' });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Explore Company' })).toBeVisible();
      await dialog.getByRole('button', { name: 'Explore Solutions' }).click();
      for (const label of ['Capital', 'Treasury', 'Institutional']) {
        await expect(dialog.locator('.mobile-nav-detail-links').getByRole('link', { name: new RegExp('^' + label) })).toBeVisible();
      }
      await dialog.getByRole('button', { name: /Back/ }).click();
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
    ['/capital', 'capital', 'rgb(21, 43, 50)'],
    ['/treasury', 'platinum', 'rgb(231, 234, 237)'],
    ['/institutional', 'institutional', 'rgb(16, 18, 20)'],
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

 test('homepage capability overview retains every route while dedicated journeys retain imagery', async ({ page }, testInfo) => {
  await page.goto('/');
  for (const [id, paths] of [['investors-title', ['/investments','/portfolio','/allocation','/intelligence']], ['business-title', ['/payments','/solutions/treasury-coordination','/solutions/capital-visibility']]] as const) {
   const region=page.locator('section[aria-labelledby="'+id+'"]');
   for (const path of paths) await expect(region.locator('[class*="compactDiscovery"]').locator('a[href="'+path+'"]')).toBeVisible();
   await expect(region.locator('[class*="compactDiscovery"] img')).toHaveCount(0);
  }
  await testInfo.attach('homepage-density-observation', {body: JSON.stringify(await page.evaluate(()=>({width:innerWidth,height:document.documentElement.scrollHeight,sections:Array.from(document.querySelectorAll('main section[aria-labelledby]')).map(section=>({name:section.getAttribute('aria-labelledby'),height:Math.round(section.getBoundingClientRect().height)}))}))),contentType:'application/json'});
  for (const route of ['/capital','/treasury']) { await page.goto(route); await expect(page.locator('section[aria-labelledby="journey-discovery"] img').first()).toBeVisible(); }
 });
