import { expect, test } from '@playwright/test';

test('reviewer captures navigation and footer interaction states', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const compact = !['desktop-1440', 'laptop-1280'].includes(info.project.name);
  const capture = async (name: string) => {
    await info.attach(name, { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
  };
  await capture('masthead');
  if (compact) {
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Navigation' });
    await expect(dialog).toBeVisible();
    await capture('mobile-navigation');
    await dialog.getByRole('button', { name: 'Explore Solutions' }).click();
    await capture('mobile-solutions');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  } else if (['desktop-1440', 'laptop-1280'].includes(info.project.name)) {
    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    await nav.getByRole('link', { name: 'Solutions', exact: true }).focus();
    await expect(nav.getByRole('button', { name: 'Open Solutions menu' })).toHaveAttribute('aria-expanded', 'true');
    await capture('desktop-solutions');
    await page.keyboard.press('Escape');
  }
  const footer = page.getByRole('contentinfo', { name: 'Neptlium footer' });
  await footer.scrollIntoViewIfNeeded();
  await info.attach('footer-directory', { body: await footer.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
  await expect(footer.getByRole('link', { name: 'Accessibility' })).toBeVisible();
});
