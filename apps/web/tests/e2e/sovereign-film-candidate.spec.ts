import { expect, test } from '@playwright/test';

test.describe('isolated Sovereign Film candidate', () => {
  test.skip(process.env.NEPTLIUM_FILM_QA !== '1', 'Candidate-specific local build only');

  test('plays, pauses on the current frame and resumes', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const film = page.locator('video[data-sovereign-film]');
    await expect(film).toHaveAttribute('data-playing', 'true', { timeout: 20000 });
    await expect(film).toHaveAttribute('data-has-frame', 'true');
    expect(await film.evaluate((v: HTMLVideoElement) => ({ muted: v.muted, loop: v.loop, inline: v.playsInline, width: v.videoWidth, height: v.videoHeight }))).toEqual({ muted: true, loop: true, inline: true, width: 1280, height: 720 });
    const pause = page.getByRole('button', { name: 'Pause background motion' });
    await pause.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Play background motion' })).toBeFocused();
    expect(await film.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(film).toHaveCSS('opacity', '1');
    const hero = page.locator('section[aria-labelledby="home-title"]');
    await expect(hero.getByRole('heading', { level: 1 })).toBeVisible();
    for (const [index, seconds] of [2, 7, 12, 17, 22].entries()) {
      await film.evaluate((v: HTMLVideoElement, seconds) => new Promise<void>((resolve, reject) => {
        v.addEventListener('seeked', () => resolve(), { once: true });
        v.addEventListener('error', () => reject(new Error('Media seek failed')), { once: true });
        v.currentTime = seconds;
      }), seconds);
      await hero.screenshot({ path: info.outputPath('film-scene-' + (index + 1) + '.png'), animations: 'disabled' });
    }
    await page.keyboard.press('Enter');
    await expect(film).toHaveAttribute('data-playing', 'true');
  });

  test('offscreen motion pauses and explicit pause survives scrolling', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    const film = page.locator('video[data-sovereign-film]');
    await expect(film).toHaveAttribute('data-playing', 'true', { timeout: 20000 });
    await page.locator('footer').scrollIntoViewIfNeeded();
    await expect(film).toHaveAttribute('data-playing', 'false');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(film).toHaveAttribute('data-playing', 'true');
    await page.getByRole('button', { name: 'Pause background motion' }).click();
    await expect(film).toHaveAttribute('data-playing', 'false');
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const play = page.getByRole('button', { name: 'Play background motion' });
    await play.scrollIntoViewIfNeeded();
    await expect(play).toBeInViewport();
    // Allow the observer callback to run after the return scroll.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(film).toHaveAttribute('data-playing', 'false');
  });

  test('reduced motion never requests film', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests: string[] = [];
    page.on('request', request => { if (request.url().includes('sovereign-film.mp4')) requests.push(request.url()); });
    await page.goto('/');
    await expect(page.locator('[data-hero-artwork] img')).toBeVisible();
    await expect(page.locator('video[data-sovereign-film]')).toHaveCount(0);
    expect(requests).toEqual([]);
  });

  test('missing media preserves artwork and customer destinations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.route('**/sovereign-film.mp4', route => route.fulfill({ status: 404, body: '' }));
    await page.goto('/');
    await expect(page.locator('video[data-sovereign-film]')).toHaveCount(0);
    await expect(page.locator('[data-hero-artwork] img')).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: 'Explore solutions', exact: true })).toBeVisible();
  });
});
