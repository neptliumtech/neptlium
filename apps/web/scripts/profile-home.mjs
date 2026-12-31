// Start the production server on loopback first. No results leave this process.
import { chromium } from '@playwright/test';

const browser = await chromium.launch();
try {
  for (const width of [390, 1440]) {
    for (let run = 1; run <= 3; run++) {
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send('Network.enable');
      await session.send('Network.setCacheDisabled', { cacheDisabled: true });
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 40, downloadThroughput: 1250000, uploadThroughput: 625000,
      });
      await page.addInitScript(() => {
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            window.paintSample = {
              tag: entry.element?.tagName, id: entry.element?.id,
              resource: entry.url && new URL(entry.url).pathname,
              lcp: entry.startTime, size: entry.size,
            };
          }
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        // A local proxy for header hydration, not a global hydration completion signal.
        function sample() {
          const controls = document.querySelectorAll('header button');
          if ([...controls].some(button => Object.keys(button).some(key =>
            key.startsWith('__reactProps$') && typeof button[key]?.onClick === 'function'))) {
            window.headerReady = performance.now();
          } else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await page.goto('http://127.0.0.1:3188/', { timeout: 120000 });
      await page.waitForFunction(() => window.headerReady && window.paintSample, null, { timeout: 60000 });
      await page.waitForTimeout(2500);
      const metrics = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const entries = performance.getEntriesByType('resource');
        const image = entries.find(e => new URL(e.name).pathname === window.paintSample.resource);
        return {
          ...window.paintSample, headerReady: window.headerReady, ttfb: nav.responseStart,
          resourceStart: image?.startTime, resourceEnd: image?.responseEnd, resourceBytes: image?.transferSize,
          transferBytes: entries.reduce((n, e) => n + e.transferSize, nav.transferSize),
          scriptBytes: entries.filter(e => e.name.includes('.js')).reduce((n, e) => n + e.transferSize, 0),
        };
      });
      console.log(JSON.stringify({ width, run, ...metrics }));
      await context.close();
    }
  }
} finally {
  await browser.close();
}
