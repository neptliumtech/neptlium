import { expect, test } from '@playwright/test';

for (const mode of ['personal', 'business'] as const) {
  test(`${mode} audience hero retains its rendered visual system`, async ({ page }) => {
    await page.goto(`/${mode}`);
    const hero = page.locator(`[data-npt-journey="${mode}"] > section`).first();
    const heading = hero.getByRole('heading', { level: 1 });
    await expect(heading).toBeVisible();
    const gutter = await heading.evaluate(element => element.getBoundingClientRect().left);
    expect(gutter, 'Audience headline must not touch the viewport edge').toBeGreaterThanOrEqual(16);
    const stage = mode === 'business'
      ? hero.locator('.uv-frame')
      : hero.getByLabel('Illustrative Neptlium Personal capital workspace');
    await expect(stage).toBeVisible();
    const control = hero.getByRole('link', { name: mode === 'business' ? 'Get started with Business' : 'Get started', exact: true });
    const colors = await control.evaluate(element => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, foreground: style.color };
    });
    expect(colors.background).not.toBe('rgba(0, 0, 0, 0)');
    expect(colors.background).not.toBe(colors.foreground);
    if (mode === 'business') {
      await expect(stage).toHaveCSS('background-color', 'rgb(16, 18, 20)');
      await expect(stage.locator('.uv-grid')).toHaveCSS('display', 'grid');
    }
    await expect(hero).toHaveAttribute('data-sovereign-plane', mode === 'business' ? 'capital' : 'paper');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2)).toBe(true);
  });
}
