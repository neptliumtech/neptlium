import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const target = process.env.NEPTLIUM_APP_BASE_URL ?? 'http://127.0.0.1:3001';

test('App serves enforced anti-framing and report-only Privy policy', async ({ page }) => {
  const response = await page.goto(target);
  expect(response).not.toBeNull();
  const headers = response!.headers();
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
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
    const blocked = page.waitForEvent('console', { predicate: msg => /refused to (display|frame)|frame-ancestors|X-Frame-Options/i.test(msg.text()), timeout: 15000 });
    await page.locator('#victim').evaluate((element, url) => { (element as HTMLIFrameElement).src = url; }, target);
    await blocked;
    await expect.poll(() => page.frames().some(frame => frame !== page.mainFrame() && frame.url().startsWith(new URL(target).origin))).toBe(false);
  } finally {
    await page.close();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
