import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { resolveTreasuryReturnDestination } from '../app/auth/return-destination.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Treasury identity entry preserves each supported destination, including organization setup', () => {
  for (const destination of [
    '/dashboard', '/dashboard/treasury', '/dashboard/investments',
    '/dashboard/allocations', '/dashboard/operations', '/dashboard/authority',
    '/dashboard/records', '/onboarding',
  ]) assert.equal(resolveTreasuryReturnDestination([destination]), destination);
});

test('Treasury rejects absent, duplicate, external, ambiguous and unsupported return targets', () => {
  const rejected = [
    [], ['/onboarding', '/dashboard'], [''], ['https://example.invalid/onboarding'],
    ['//example.invalid'], ['/dashboard.evil'], ['/dashboard/../onboarding'],
    ['/dashboard/authority/extra'], ['/dashboard%2fauthority'], ['/dashboard\\authority'],
    ['/dashboard?next=//example.invalid'], ['/onboarding?token=x'],
    ['/onboarding#step'], ['/onboarding/'], [' /onboarding'],
    ['/dashboard/unknown'], ['/dashboard\n'],
  ];
  for (const values of rejected) {
    assert.equal(resolveTreasuryReturnDestination(values), '/dashboard', JSON.stringify(values));
  }
});

test('Treasury proxy and sign-in use the same return boundary and require a session', () => {
  const proxy = read('../proxy.ts');
  const form = read('../app/auth/sign-in/sign-in-form.tsx');
  assert.match(proxy, /resolveTreasuryReturnDestination\(\[pathname\]\)/);
  assert.match(proxy, /resolveTreasuryReturnDestination\(request\.nextUrl\.searchParams\.getAll\('next'\)\)/);
  assert.match(form, /resolveTreasuryReturnDestination\(search\.getAll\('next'\)\)/);
  assert.match(form, /result\.error \|\| !result\.data\.session/);
  assert.match(form, /if \(submitting\.current\) return/);
  assert.match(form, /catch\s*\{/);
  assert.match(form, /finally\s*\{\s*submitting\.current = false;\s*setPending\(false\)/);
  assert.doesNotMatch(form, /startsWith\('\/dashboard'\)|result\.error\.message/);
});

test('Treasury reuses the production identity entry without exposing credentials or cross-environment redirects', () => {
  const page = read('../app/auth/sign-in/page.tsx');
  assert.match(page, /process\.env\.VERCEL_ENV === 'production'/);
  for (const path of ['forgot-password', 'auth/sign-up']) {
    assert.ok(page.includes('https://app.neptlium.com/' + path));
  }
  assert.match(page, /referrerPolicy="no-referrer"/);
  assert.match(page, /personal Capital account stays separate/);
  assert.doesNotMatch(page, /\?next=|access_token|refresh_token/);
});
