// Run from apps/app with Playwright available to Node and a local Chromium executable.
// node test/browser/capital.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');
const host = '127.0.0.1';
async function listen(server) {
  server.listen(0, host);
  await once(server, 'listening');
  return server.address().port;
}
const reservation = createServer();
const port = await listen(reservation);
const origin = 'http://' + host + ':' + port;
const user = {
  id: randomUUID(),
  email: 'capital@example.invalid',
  role: 'authenticated',
  aud: 'authenticated',
  app_metadata: {},
  user_metadata: {},
};
const password = randomUUID();
const access = randomUUID();
let historyPage = false,
  aliasesFailed = false,
  failed = true,
  revoked = false,
  logins = 0,
  reads = 0;
const writes = [];
const intent = randomUUID();
let creates = 0,
  lookups = 0;
const address = '0x' + '12'.repeat(20);
const fixture = createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('access-control-allow-headers', '*');
  res.setHeader('access-control-allow-methods', 'POST,GET,OPTIONS');
  const reply = (status, data = {}) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  const path = new URL(req.url, origin).pathname;
  if (req.method === 'OPTIONS') return reply(200);
  if (req.method === 'POST' && req.url === '/auth/v1/token?grant_type=password') {
    let body = '';
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    if (input.email !== user.email || input.password !== password) return reply(400);
    logins++;
    return reply(200, {
      user,
      access_token: access,
      refresh_token: randomUUID(),
      token_type: 'bearer',
      expires_in: 3600,
    });
  }
  if (
    req.method === 'POST' &&
    path === '/v1/funding/intents' &&
    !revoked &&
    req.headers.authorization === 'Bearer ' + access &&
    req.headers['idempotency-key']
  ) {
    creates++;
    return reply(201, { id: intent, rail: 'USDC_BASE', state: 'CREATED', replayed: false });
  }
  if (req.method !== 'GET') {
    writes.push(path);
    return reply(405);
  }
  if (revoked || req.headers.authorization !== 'Bearer ' + access)
    return reply(401, { message: 'Session expired' });
  switch (path) {
    case '/auth/v1/user':
      return reply(200, user);
    case '/v1/account/context':
      return reply(200, {
        id: user.id,
        email: user.email,
        role: 'user',
        fullName: 'Capital Fixture',
      });
    case '/v1/capital-account/balances':
      reads++;
      return reply(200, {
        state: 'VALUE',
        source: 'NEPTLIUM_CANONICAL_LEDGER',
        contract_version: 2,
        balances: [
          {
            asset: 'USDC',
            network: 'BASE',
            decimals: 6,
            atomic_precision: 6,
            total_atomic: '10000000',
            available_atomic: '6000000',
            pending_atomic: '500000',
            reserved_atomic: '1000000',
            restricted_atomic: '2500000',
          },
        ],
      });
    case '/v1/funding/activity':
      if (historyPage && !failed)
        return reply(200, {
          state: 'VALUE',
          data: Array.from({ length: 11 }, (_, i) => ({
            id: 'deposit-search-' + i,
            asset: 'ETH',
            network: 'BASE',
            rail: 'ETH_BASE',
            state: i === 0 ? 'RECONCILED' : 'PENDING',
            amount_atomic: null,
            created_at: '2025-01-01T12:00:00Z',
            updated_at: '2025-01-02T12:00:00Z',
          })),
        });
      return failed ? reply(503) : reply(200, { state: 'EMPTY', data: [] });
    case '/v1/treasury/aliases':
      if (aliasesFailed) return reply(503);
      return reply(200, {
        state: 'VALUE',
        data: [
          {
            id: 'verified',
            destination_type: 'crypto_address',
            created_at: '2025-03-01T12:00:00Z',
            alias: 'Verified recipient',
            verification_state: 'verified',
            activation_state: 'active',
          },
          {
            id: 'bank',
            alias: 'Bank account',
            destination_type: 'bank_destination',
            verification_state: 'verified',
            activation_state: 'active',
            created_at: '2025-03-01T12:00:00Z',
          },
          {
            id: 'pending',
            destination_type: 'crypto_address',
            created_at: '2025-03-01T12:00:00Z',
            alias: 'Pending recipient',
            verification_state: 'pending',
            activation_state: 'active',
          },
        ],
      });
    case '/v1/treasury/transfers':
      return reply(200, {
        state: 'VALUE',
        data: [
          {
            id: 'transfer-fixture',
            asset: 'USDC',
            network: 'BASE',
            rail: 'USDC_BASE',
            state: 'SETTLED',
            amount_atomic: '1250000',
            created_at: '2025-03-01T12:00:00Z',
            updated_at: '2025-03-02T12:00:00Z',
          },
        ],
      });
    case '/v1/funding/capabilities':
      return reply(200, {
        capabilities: [{ code: 'USDC_BASE', asset: 'USDC', network: 'BASE', state: 'ENABLED' }],
      });
    case '/v1/capital-account/deposit-instructions':
      if (new URL(req.url, origin).searchParams.get('funding_intent_id') !== intent)
        return reply(404);
      lookups++;
      return reply(200, {
        funding_intent_id: intent,
        capability: 'USDC_BASE',
        asset: 'USDC',
        network: lookups === 2 ? 'OTHER' : 'BASE',
        state: lookups === 1 ? 'PENDING' : 'ENABLED',
        deposit_address: address,
      });
    case '/v1/treasury/transfer-capabilities':
      return reply(200, {
        capabilities: [
          { code: 'USDC_BASE', asset: 'USDC', network: 'BASE', state: 'DISABLED' },
          { code: 'ETH_BASE', asset: 'ETH', network: 'BASE', state: 'DISABLED' },
        ],
      });
    default:
      return reply(503);
  }
});
const backend = 'http://' + host + ':' + (await listen(fixture));
await new Promise((resolve) => reservation.close(resolve));
const originalTypes = readFileSync('next-env.d.ts', 'utf8');
const app = spawn(
  process.execPath,
  [require.resolve('next/dist/bin/next'), 'dev', '--hostname', host, '--port', String(port)],
  {
    detached: true,
    stdio: 'inherit',
    env: {
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_SITE_URL: origin,
      NEXT_PUBLIC_SUPABASE_URL: backend,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
      NEPTLIUM_API_URL: backend,
    },
  },
);
let browser, page;
try {
  for (let i = 0; i < 100; i++) {
    if (app.exitCode !== null) throw Error('Next exited');
    if (await fetch(origin + '/icon.svg', { signal: AbortSignal.timeout(10000) }).catch(() => null))
      break;
    await delay(200);
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  });
  page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(90000);
  await page.route('**/*', (route) =>
    [origin, backend].includes(new URL(route.request().url()).origin)
      ? route.continue()
      : route.abort(),
  );
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/dashboard/capital');
  assert.match(page.url(), /auth\/sign-in/);
  await page.locator('input[type=email]').fill(user.email);
  await page.locator('input[type=password]').fill(password);
  await page.locator('button[type=submit]').click();
  await page.waitForURL(origin + '/dashboard/capital', { timeout: 60000 });
  const visible = (text) => page.getByText(text, { exact: false }).first().waitFor();
  await visible('Restricted 25.0%');
  await visible('Pending 5.0%');
  await visible('Funding history unavailable');
  assert.equal(logins, 1);
  assert.ok(reads > 0);
  await page.getByRole('link', { name: 'Check funding history again' }).click();
  await visible('Funding history is unavailable');
  await page.locator('summary').filter({ hasText: 'View transfer details' }).press('Enter');
  await visible('Reference: transfer-fixture');
  await visible('Await reconciliation');
  await visible('1.25 USDC');
  failed = false;
  await page.getByRole('button', { name: 'Reload account data' }).click();
  await page.waitForFunction(
    () =>
      location.hash === '#activity' &&
      !document.body?.innerText.includes('Funding history is unavailable') &&
      document.body?.innerText.includes('View transfer details'),
  );
  for (const width of [1280, 768, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.getByRole('tab', { name: 'Capital State' }).click();
    await visible('2.5 USDC');
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'balance overflow ' + width,
    );
    await page.getByRole('tab', { name: 'Movement' }).click();
    await visible('Await reconciliation');
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow ' + width,
    );
    const amount = page.locator('#withdraw-amount');
    const recipient = page.locator('#withdraw-destination');
    assert.equal(await recipient.locator('option').count(), 2);
    await recipient.selectOption('verified');
    await amount.fill('-1');
    await visible('Use digits and a decimal point only');
    assert.equal(await amount.inputValue(), '-1');
    await amount.fill('6.000001');
    await visible('Amount exceeds the available balance');
    await amount.fill('5.999999');
    await visible('0.000001 USDC');
    await visible('Transfers and withdrawals are unavailable');
    await page.locator('#withdraw-asset').selectOption('ETH_BASE');
    assert.equal(await amount.inputValue(), '');
    assert.equal(await recipient.inputValue(), '');
    await amount.fill('1');
    await visible('Available balance or asset precision unavailable');
    await page.locator('#withdraw-asset').selectOption('USDC_BASE');
    process.stdout.write('PASS width ' + width + '\n');
  }
  await page.reload();
  await visible('Await reconciliation');
  aliasesFailed = true;
  await page.reload();
  await visible('Saved destinations could not be checked');
  assert.ok(await page.locator('#withdraw-destination').isDisabled());
  await page.getByRole('button', { name: 'Manage destinations' }).click();
  assert.ok(await page.getByRole('button', { name: 'Save for verification' }).isDisabled());
  aliasesFailed = false;
  await page.getByRole('button', { name: 'Reload account data' }).click();
  const choices = page.getByRole('button', { name: /^Review with / });
  await choices.first().waitFor();
  assert.equal(await choices.count(), 1);
  await choices.first().press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'withdraw-amount');
  assert.equal(await page.locator('#withdraw-destination').inputValue(), 'verified');
  await page.locator('#withdraw-amount').fill('3');
  await page.locator('#withdraw-destination').selectOption('');
  assert.equal(await page.locator('#withdraw-amount').inputValue(), '');
  process.stdout.write('PASS destination recovery, recipient filtering and review reset\n');
  failed = true;
  await page.getByRole('tab', { name: 'Capital Context' }).click();
  historyPage = true;
  await page.getByRole('link', { name: 'Full context' }).click();
  await visible('Deposit history unavailable.');
  await visible('1.25 USDC');
  await page.locator('summary').filter({ hasText: 'Transfer · USDC' }).press('Enter');
  await visible('Reference: transfer-fixture');
  await visible('Settlement recorded. Reconciliation has not been confirmed.');
  assert.equal(await page.getByText('No capital activity yet').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const search = page.getByRole('searchbox', { name: 'Reference, asset or network' });
  await search.fill('deposit-search');
  await visible('No matches in loaded records. Some history is unavailable.');
  assert.ok(!page.url().includes('deposit-search'));
  failed = false;
  await page.getByRole('link', { name: 'Reload activity' }).click();
  await page.getByText('Deposit history unavailable.').waitFor({ state: 'hidden' });
  await visible('1.25 USDC');
  await visible('Showing 10 of 12 matching records.');
  await page.getByRole('button', { name: 'Show more transactions' }).click();
  await visible('Showing 12 of 12 matching records.');
  await search.fill('  DePoSiT-SeArCh-10  ');
  await visible('Showing 1 of 1 matching records.');
  await page.locator('summary').press('Enter');
  await visible('Reference: deposit-search-10');
  await search.fill('base');
  await page.getByLabel('Transaction type').selectOption('Deposit');
  await page.getByLabel('Transaction status').selectOption('RECONCILED');
  await visible('Showing 1 of 1 matching records.');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await visible('Showing 10 of 12 matching records.');
  historyPage = false;
  await page.getByRole('link', { name: 'Back to Capital Account' }).click();
  await visible('View transfer details');
  process.stdout.write('PASS partial transaction history, keyboard details and retry\n');
  await page.goto(origin + '/dashboard/deposit/crypto');
  await page.getByRole('button', { name: 'Get deposit instructions' }).click();
  await visible('Your address is not ready yet');
  await visible(intent);
  assert.equal(await page.getByText(address).count(), 0);
  await page.getByRole('button', { name: 'Check this request again' }).click();
  await visible('The deposit route does not match this request');
  assert.equal(await page.getByText(address).count(), 0);
  await page.reload();
  await page.getByRole('button', { name: 'Get deposit instructions' }).click();
  await visible(address);
  await visible('Ready to receive');
  assert.equal(creates, 1);
  assert.equal(lookups, 3);
  await page.locator('summary').filter({ hasText: 'Sent the wrong asset' }).press('Enter');
  await visible('Recovery may not be possible');
  revoked = true;
  await page.reload();
  await page.waitForURL(/auth\/sign-in/);
  assert.deepEqual(writes, []);
  assert.deepEqual(errors, []);
  process.stdout.write(
    'PASS Capital login, partial history recovery, refresh, revocation and one synthetic funding intent across three lookups\n',
  );
} catch (error) {
  if (page)
    console.error(
      page.url(),
      (
        await page
          .locator('body')
          .innerText({ timeout: 3000 })
          .catch(() => '')
      ).slice(0, 650),
    );
  throw error;
} finally {
  await browser?.close();
  if (app.exitCode === null) {
    process.kill(-app.pid, 'SIGTERM');
    await once(app, 'exit');
  }
  if (
    readFileSync('next-env.d.ts', 'utf8') ===
    originalTypes
      .replaceAll('./.next/types/', './.next/dev/types/')
      .replace(
        'import "./.next/dev/types/routes.d.ts";',
        'import "./.next/dev/types/routes.d.ts";\nimport "./.next/dev/types/root-params.d.ts";',
      )
  )
    writeFileSync('next-env.d.ts', originalTypes);
  fixture.closeAllConnections();
  fixture.close();
}
