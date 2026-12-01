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
    await expect(header).toHaveCSS('background-color', 'rgb(11, 12, 14)');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(hero.getByRole('heading', { level: 1 })).toHaveText('Connecting capital, commerce and opportunity.');
    await expect(hero.getByRole('link', { name: 'Contact sales' })).toHaveAttribute('href', '/contact');
    await expect(hero.getByRole('link', { name: 'Explore solutions' })).toHaveAttribute('href', '/solutions');
    const productsSection = page.getByRole('region', { name: 'One identity. Distinct financial experiences.' });
    await expect(productsSection.getByRole('link', { name: 'Create a Capital account' })).toHaveAttribute('href', 'https://app.neptlium.com/auth/sign-up');
    await expect(productsSection.getByRole('link', { name: 'Sign in to Capital' })).toHaveAttribute('href', 'https://app.neptlium.com/auth/sign-in');
    await expect(page.locator('main')).toContainText('A described workflow does not establish live execution or settlement availability.');
    await expect(page.locator('main')).toContainText('subject to availability and eligibility');
    await expect(page.locator('section[aria-labelledby="solutions-title"] h3')).toHaveCount(7);
    expect(await contrast(page, '#home-title', '#main-content > div')).toBeGreaterThan(7);
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    expect(await contrast(page, '[class*="hero"] [class*="lead"]', '#main-content > div')).toBeGreaterThan(4.5);
    expect(await contrast(page, 'section[aria-labelledby="products-title"] h3', '#main-content > div')).toBeGreaterThan(4.5);
    expect(await contrast(page, 'section[aria-labelledby="products-title"] [class*="audienceRows"] p', '#main-content > div')).toBeGreaterThan(4.5);

    const primary = hero.getByRole('link', { name: 'Contact sales' });
    const secondary = hero.getByRole('link', { name: 'Explore solutions' });
    for (const action of [primary, secondary]) {
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await action.focus();
      await expect(action).toHaveCSS('outline-style', 'solid');
      await expect(action).toHaveCSS('outline-width', '2px');
    }
    if (testInfo.project.use.viewport!.width >= 980) {
      const nav = page.getByRole('navigation', { name: 'Primary navigation' });
      const products = nav.getByRole('link', { name: 'Products', exact: true });
      const solutions = nav.getByRole('link', { name: 'Solutions', exact: true });
      const a = (await products.boundingBox())!;
      const b = (await solutions.boundingBox())!;
      expect(a.x - b.x - b.width).toBeGreaterThanOrEqual(12);
      expect(await contrast(page, '.command-nav-group > a', '.site-header')).toBeGreaterThan(4.5);
      await products.focus();
      await expect(nav.getByRole('link', { name: /Portfolio/ }).first()).toBeVisible();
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
    await expect(header).toHaveCSS('background-color', 'rgb(11, 12, 14)');
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThan(7);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', preference === 'system' ? 'dark' : preference);
    await expect(header).toHaveCSS('background-color', 'rgb(11, 12, 14)');
    await page.getByRole('link', { name: 'Neptlium home' }).first().focus();
  });
}
