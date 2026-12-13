import { expect, test, type Page } from '@playwright/test';

// Public family surfaces. /institutional is a FinancialJourney with a fixed editorial plane, and
// /products is the shared platform index, both covered below.
const routes = ['/infrastructure', '/intelligence'] as const;
const preferences = ['dark', 'light', 'system'] as const;
const before = process.env.NEPTLIUM_VISUAL_PHASE === 'before';

// Approved Web-scoped Sovereign Chromatic Architecture (packages/ui/src/styles/tokens.css,
// html[data-neptlium-surface='web']): canvas is Obsidian #101214 / Pure White, surface-1 is
// ink-800 #232629 / paper-100 #F7F8F8.
const surfaces = {
  dark: { canvas: 'rgb(16, 18, 20)', surface: 'rgb(35, 38, 41)' },
  light: { canvas: 'rgb(255, 255, 255)', surface: 'rgb(247, 248, 248)' },
} as const;
// Institutional fixed plane: sovereign-teal-900 #002B29 with Pure White text, independent of appearance.
const institutionalPlane = 'rgb(0, 43, 41)';

async function contrast(page: Page, selector: string, backgroundSelector: string) {
  return page.evaluate(({ selector, backgroundSelector }) => {
    function rgb(value: string) {
      const values = value.match(/[\d.]+/g)?.map(Number);
      if (!values || values.length < 3) throw new Error(`Unsupported computed color ${value}`);
      return values.slice(0, 3);
    }
    function luminance(color: number[]) {
      const channels = color.map((value) => value / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
    }
    const element = document.querySelector(selector);
    const background = document.querySelector(backgroundSelector);
    if (!element || !background) throw new Error('Missing contrast target');
    const foreground = luminance(rgb(getComputedStyle(element).color));
    const surface = luminance(rgb(getComputedStyle(background).backgroundColor));
    return (Math.max(foreground, surface) + 0.05) / (Math.min(foreground, surface) + 0.05);
  }, { selector, backgroundSelector });
}

for (const route of routes) {
  for (const preference of preferences) {
    test(`${route} ${preference}: semantic surfaces, contrast and responsive layout`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
      await page.addInitScript((preference) => localStorage.setItem('neptlium-theme', preference), preference);
      await page.goto(route, { waitUntil: 'networkidle' });
      const slug = route.slice(1);
      const visualSample = ['infrastructure', 'intelligence'].includes(slug)
        && ['desktop-1440', 'mobile-390'].includes(testInfo.project.name)
        && preference !== 'system';

      if (before) {
        if (visualSample) {
          await page.screenshot({ path: testInfo.outputPath(`before-${slug}-${preference}-${testInfo.project.name}.png`), fullPage: true, animations: 'disabled' });
        }
        return;
      }

      const resolved = preference === 'light' ? 'light' : 'dark';
      await expect(page.locator('html')).toHaveAttribute('data-theme', resolved);
      await expect(page.locator('html')).toHaveAttribute('data-theme-preference', preference);
      const family = page.locator('.family-page');
      await expect(family).toHaveCSS('background-color', surfaces[resolved].canvas);
      await expect(page.locator('.family-grid')).toHaveCSS('background-color', surfaces[resolved].surface);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
      const shell = await page.locator('.family-shell').boundingBox();
      expect(shell?.x).toBeGreaterThanOrEqual(19);
      expect(shell?.width).toBeLessThan(testInfo.project.use.viewport!.width);
      expect(await contrast(page, '.family-label', '.family-page')).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(page, '.family-card > p', '.family-grid')).toBeGreaterThanOrEqual(4.5);
      expect(await contrast(page, '.family-card h2', '.family-grid')).toBeGreaterThanOrEqual(4.5);
      await expect(page.locator('.site-header')).toHaveCSS('background-color', surfaces.dark.canvas);
      expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThanOrEqual(4.5);
      if (testInfo.project.use.viewport!.width >= 980) {
        expect(await contrast(page, '.desktop-command-nav a', '.site-header')).toBeGreaterThanOrEqual(4.5);
      }
      const actionSelector = '.family-action-primary';
      const action = page.locator(actionSelector).first();
      const actionBox = await action.boundingBox();
      expect(actionBox?.height).toBeGreaterThanOrEqual(44);
      {
        expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
        await action.hover();
        expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
        await action.focus();
        await expect(action).toHaveCSS('outline-style', 'solid');
        await expect(action).toHaveCSS('outline-width', '2px');
        await page.keyboard.press('Tab');
        await action.scrollIntoViewIfNeeded();
        const pressedBox = await action.boundingBox();
        if (!pressedBox) throw new Error('Missing action bounds');
        await page.mouse.move(pressedBox.x + pressedBox.width / 2, pressedBox.y + pressedBox.height / 2);
        await page.mouse.down();
        expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
        await page.mouse.move(2, 2);
        await page.mouse.up();
      }
      const closing = page.locator('.marketing-conversion');
      await expect(closing).toHaveCSS('background-color', surfaces[resolved].surface);
      expect(await contrast(page, '.elite-conversion-primary', '.elite-conversion-primary')).toBeGreaterThanOrEqual(4.5);
      await page.mouse.click(2, 2);
      await page.evaluate(() => document.fonts.ready);

      if (visualSample) {
        await page.screenshot({ path: testInfo.outputPath(`after-${slug}-${preference}-${testInfo.project.name}.png`), fullPage: true, animations: 'disabled' });
        await expect(family).toHaveScreenshot(`${slug}-${preference}.png`, { animations: 'disabled', maxDiffPixelRatio: 0.005 });
      }
      if (preference === 'system') {
        await page.emulateMedia({ colorScheme: 'light' });
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        await page.reload({ waitUntil: 'networkidle' });
        await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
        await page.emulateMedia({ colorScheme: 'dark' });
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      }
    });
  }
}

for (const preference of preferences) {
  test(`/institutional ${preference}: fixed editorial plane, contrast and responsive layout`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.addInitScript((preference) => localStorage.setItem('neptlium-theme', preference), preference);
    await page.goto('/institutional', { waitUntil: 'networkidle' });
    if (before) return;

    const resolved = preference === 'light' ? 'light' : 'dark';
    await expect(page.locator('html')).toHaveAttribute('data-theme', resolved);
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', preference);
    const hero = page.locator('main section[aria-labelledby="journey-title"][data-sovereign-plane="institutional"]');
    await expect(hero).toHaveCount(1);
    await expect(hero).toHaveCSS('background-color', institutionalPlane);
    await expect(hero.locator('h1')).toHaveCSS('color', 'rgb(255, 255, 255)');
    const objectives = page.locator('main section').nth(1);
    await expect(objectives).toHaveCSS('background-color', surfaces[resolved].surface);
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
    const shell = await hero.locator(':scope > div').first().boundingBox();
    expect(shell?.x).toBeGreaterThanOrEqual(19);
    expect(shell?.width).toBeLessThan(testInfo.project.use.viewport!.width);

    const heroSelector = 'main section[aria-labelledby="journey-title"][data-sovereign-plane="institutional"]';
    for (const text of ['h1', 'p:first-of-type', 'p:nth-of-type(2)']) {
      expect(await contrast(page, `${heroSelector} ${text}`, heroSelector)).toBeGreaterThanOrEqual(4.5);
    }
    expect(await contrast(page, 'main section:nth-of-type(2) h3', 'main section:nth-of-type(2)')).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(page, 'main section:nth-of-type(2) article p', 'main section:nth-of-type(2)')).toBeGreaterThanOrEqual(4.5);
    await expect(page.locator('.site-header')).toHaveCSS('background-color', surfaces.dark.canvas);
    expect(await contrast(page, '.site-header .brand', '.site-header')).toBeGreaterThanOrEqual(4.5);
    if (testInfo.project.use.viewport!.width >= 980) {
      expect(await contrast(page, '.desktop-command-nav a', '.site-header')).toBeGreaterThanOrEqual(4.5);
    }

    const actionSelector = `${heroSelector} a[href="/contact#institutional"]`;
    const action = page.locator(actionSelector);
    await expect(action).toHaveCount(1);
    expect((await action.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
    await action.hover();
    expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
    await page.mouse.move(2, 2);
    await page.locator('.site-header .brand').focus();
    await page.keyboard.press('Tab');
    await action.focus();
    await expect(action).toHaveCSS('outline-style', 'solid');
    await expect(action).toHaveCSS('outline-width', '2px');
    const pressedBox = await action.boundingBox();
    if (!pressedBox) throw new Error('Missing action bounds');
    await page.mouse.move(pressedBox.x + pressedBox.width / 2, pressedBox.y + pressedBox.height / 2);
    await page.mouse.down();
    expect(await contrast(page, actionSelector, actionSelector)).toBeGreaterThanOrEqual(4.5);
    await page.mouse.move(2, 2);
    await page.mouse.up();

    if (preference === 'system') {
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await expect(hero).toHaveCSS('background-color', institutionalPlane);
      await expect(objectives).toHaveCSS('background-color', surfaces.light.surface);
      await page.reload({ waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await page.emulateMedia({ colorScheme: 'dark' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect(hero).toHaveCSS('background-color', institutionalPlane);
    }
  });
}

for (const preference of preferences) {
  test(`/products ${preference}: platform index surfaces, availability and responsive layout`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.addInitScript((preference) => localStorage.setItem('neptlium-theme', preference), preference);
    await page.goto('/products', { waitUntil: 'networkidle' });
    if (before) return;

    const resolved = preference === 'light' ? 'light' : 'dark';
    await expect(page.locator('html')).toHaveAttribute('data-theme', resolved);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('One platform. Purpose-built experiences.');
    const index = page.locator('main [class*="platformIndex"]');
    await expect(index.getByRole('heading', { level: 2 })).toHaveText(['Neptlium Capital', 'Neptlium Treasury', 'Neptlium Infrastructure', 'Neptlium Institutional']);
    await expect(index.locator('[data-availability="planned"]')).toHaveText('Planned');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
    expect(await contrast(page, 'main [class*="platformFamily"] h2', 'main section[data-sovereign-plane="obsidian"]')).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(page, 'main [class*="platformFamily"] > p:not([class*="platformMeta"])', 'main section[data-sovereign-plane="obsidian"]')).toBeGreaterThanOrEqual(4.5);
    const action = index.getByRole('link', { name: 'Explore Neptlium Capital' });
    await expect(action).toHaveAttribute('href', '/capital');
    expect((await action.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await action.focus();
    await expect(action).toHaveCSS('outline-style', 'solid');
    await expect(page.locator('.site-header')).toHaveCSS('background-color', surfaces.dark.canvas);
    if (testInfo.project.use.viewport!.width >= 980) {
      expect(await contrast(page, '.desktop-command-nav a', '.site-header')).toBeGreaterThanOrEqual(4.5);
    }
  });
}
