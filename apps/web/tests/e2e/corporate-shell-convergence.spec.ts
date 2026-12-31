import { expect, test } from '@playwright/test';

test('corporate shell preserves distinct entrances and dark-plane brand colours', async ({page}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const footer = page.getByRole('contentinfo', { name: 'Neptlium footer' });
  for (const [label, href] of [['Personal','/personal'],['Business','/business']]) {
    await expect(footer.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', href);
  }
  await expect(footer.getByRole('navigation', {name:'Social media'})).toBeVisible();
  const wide = info.project.use.viewport!.width > 68*16;
  if (wide) {
    const nav = page.getByRole('navigation', {name:'Primary navigation'});
    for (const label of ['Personal','Business','Solutions','Company']) {
      await expect(nav.getByRole('link', {name:label,exact:true})).toBeVisible();
    }
  }
  const appearance = page.getByLabel('Appearance');
  for (const mode of ['light','dark']) {
    await appearance.selectOption(mode);
    await expect(page.locator('html')).toHaveAttribute('data-theme',mode);
    for (const scope of [page.locator('.site-header'),footer]) {
      const mark = scope.locator('.brand-mark-flow');
      if (await mark.count()) {
        for (const [i, fill] of ['rgb(130, 154, 150)','rgb(191, 197, 203)','rgb(120, 132, 137)'].entries()) {
          await expect(mark.locator('path').nth(i)).toHaveCSS('fill',fill);
        }
      } else {
        await expect(scope.locator('.brand-mark')).toHaveCount(1);
      }
    }
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+2)).toBe(true);
});

test('infrastructure directs visitors to integration resources, not retired status promotion', async ({page})=>{
  await page.goto('/infrastructure');
  const main = page.locator('main');
  const hero = main.getByRole('region', { name: 'Build on Neptlium.' });
  const products = main.getByRole('region', { name: 'Infrastructure products' });
  for (const section of [hero, products]) {
    const docs = section.getByRole('link', { name: 'Open documentation', exact: true });
    await expect(docs).toBeVisible();
    await expect(docs).toHaveAttribute('href', 'https://docs.neptlium.com');
  }
  await expect(main.getByRole('link',{name:'Discuss integration'})).toHaveAttribute('href','/contact');
  await expect(main.getByRole('link',{name:'Explore Pay'})).toHaveAttribute('href','https://pay.neptlium.com');
  await expect(main.getByRole('link',{name:'Read API documentation'})).toHaveAttribute('href','https://docs.neptlium.com');
  await expect(main.getByRole('link',{name:'View system status'})).toHaveCount(0);
});
