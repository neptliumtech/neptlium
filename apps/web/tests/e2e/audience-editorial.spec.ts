import { expect, test } from '@playwright/test';
test('homepage audience artwork supports distinct customer journeys', async ({page}) => {
 await page.goto('/');
 const region=page.locator('section[aria-labelledby="audience-title"]');
 for(const [route,kind] of [['/personal','capital'],['/business','treasury']]) {
  await expect(region.locator('a[href="'+route+'"]')).toBeVisible();
  const image=region.locator('figure[data-kind="'+kind+'"] img');
  await image.scrollIntoViewIfNeeded();
  await image.evaluate((node:HTMLImageElement)=>node.decode());
  await expect(image).toHaveAttribute('alt','');
 }
 await expect(region.locator('a[href="/institutional"]')).toBeVisible();
 await expect(region).toContainText('Institutional · Planned');
});
