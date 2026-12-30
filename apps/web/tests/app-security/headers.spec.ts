import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const target = process.env.NEPTLIUM_APP_BASE_URL ?? 'http://127.0.0.1:3001/auth/sign-in';

test('App serves enforced anti-framing and report-only Privy policy', async ({ page }) => {
  const response = await page.goto(target);
  expect(response).not.toBeNull();
  expect(response!.ok()).toBe(true);
  expect(response!.url()).toBe(new URL(target).href);
  expect(page.url()).toBe(new URL(target).href);
  const headers = response!.headers();
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['content-security-policy']).toBe("frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
  expect(headers['content-security-policy-report-only']).toContain('frame-src https://auth.privy.io ');
  expect(headers['content-security-policy-report-only']).toContain("default-src 'self'");
  expect(headers['content-security-policy']).not.toContain('default-src');
});

test('cross-origin parent cannot embed App document', async ({ page }) => {
  const server = createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end('<iframe id="victim"></iframe>');
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await page.goto('http://127.0.0.1:' + (server.address() as AddressInfo).port);
    const victim = page.frames().find(frame => frame.parentFrame() === page.mainFrame());
    if (!victim) throw new Error('Missing victim iframe');
    const origin = new URL(target).origin;
    const blocked = page.waitForEvent('console', {
      predicate: message =>
        message.type() === 'error' &&
        message.text().includes(origin) &&
        !/report.only/i.test(message.text()) &&
        /frame-ancestors|X-Frame-Options/i.test(message.text()),
      timeout: 15000,
    });
    const completed = page.waitForEvent('framenavigated', {
      predicate: frame => frame === victim && frame.url() !== 'about:blank',
      timeout: 15000,
    });
    await Promise.all([
      blocked,
      completed,
      page.locator('#victim').evaluate((element, url) => {
        (element as HTMLIFrameElement).src = url;
      }, target),
    ]);
    expect(victim.url()).toBe('chrome-error://chromewebdata/');
  } finally {
    await page.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
