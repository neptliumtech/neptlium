import { expect, test } from '@playwright/test';

test('institutional checklist remains a session-only discussion example', async ({ page }) => {
  await page.goto('/institutional');
  const workshop = page.getByRole('region', { name: 'Prepare for a requirements conversation.' });
  await expect(workshop.getByRole('checkbox')).toHaveCount(3);
  await workshop.getByRole('checkbox').first().check();
  await expect(workshop.getByRole('status')).toContainText('1 of 3 example topics reviewed');
  await workshop.getByRole('button', { name: 'Family offices', exact: true }).click();
  await expect(workshop.getByRole('status')).toContainText('0 of 3 example topics reviewed');
  await expect(workshop.getByRole('checkbox').first()).toHaveAccessibleName('Separate entity and beneficial ownership records.');
  await workshop.getByRole('checkbox').last().check();
  await workshop.getByRole('button', { name: 'Reset discussion checklist' }).click();
  await expect(workshop.getByRole('checkbox').last()).not.toBeChecked();
  await expect(workshop.getByRole('link', { name: 'Discuss institutional requirements' })).toHaveAttribute('href', '/contact#institutional');
  await expect(workshop.locator('form')).toHaveCount(0);
  await page.reload();
  await expect(workshop.getByRole('status')).toContainText('0 of 3 example topics reviewed');
});
