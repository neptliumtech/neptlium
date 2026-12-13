import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { identityVerificationSummary } from '../lib/account/identity-verification.ts';
import { securityEventLabel } from '../lib/account/security-activity.ts';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const settingsPage = (name) => read(`app/dashboard/settings/${name}/page.tsx`);

const view = (record, capability = 'AVAILABLE') => ({ capability, record, can_start: false });

test('hub verification summary repeats the API status and never infers an outcome', () => {
  assert.equal(identityVerificationSummary(null), 'Status unavailable');
  assert.equal(identityVerificationSummary(view({ state: 'UNAVAILABLE' })), 'Status unavailable');
  assert.equal(
    identityVerificationSummary(view({ state: 'NOT_CONFIGURED' }, 'NOT_ENABLED')),
    'Not available yet',
  );
  assert.equal(identityVerificationSummary(view({ state: 'EMPTY' })), 'Not verified');
  for (const [status, label] of [
    ['PENDING', 'Pending'],
    ['ACTION_REQUIRED', 'Action required'],
    ['VERIFIED', 'Verified'],
  ]) {
    const record = {
      state: 'VALUE',
      value: { status, updated_at: '2026-12-01T00:00:00.000Z', action_required_reason: null },
    };
    assert.equal(identityVerificationSummary(view(record)), label);
  }
});

test('security activity uses customer wording and never upgrades unknown events', () => {
  assert.equal(securityEventLabel('login'), 'Signed in');
  assert.equal(securityEventLabel('password_updated'), 'Password changed');
  assert.equal(securityEventLabel('sessions_revoked'), 'Signed out of other sessions');
  assert.equal(securityEventLabel('device_trusted'), 'Device trusted');
  assert.equal(securityEventLabel(''), 'Security event');

  const activity = read('components/settings/SecurityActivity.tsx');
  assert.match(activity, /Security activity unavailable/);
  assert.match(activity, /No security activity recorded/);
  assert.doesNotMatch(activity, /\/v1\/|createClient|\.from\(/);
});

test('settings hub reads account facts from the server and keeps sign out', () => {
  const hub = read('app/dashboard/settings/page.tsx');
  assert.match(hub, /await requireUser\(\)/);
  assert.match(hub, /getSessionDetails\(\)/);
  assert.match(hub, /getAccountContext\(\)\.catch/);
  assert.match(hub, /identityVerificationSummary\(status\?\.identity_verification \?\? null\)/);
  // Unknown is not the same as missing.
  assert.match(hub, /account \? 'Name not added' : 'Name unavailable'/);
  assert.doesNotMatch(hub, /Not provided/);
  assert.match(hub, /<AccountSignOut \/>/);
  assert.doesNotMatch(hub, /complianceStatus/);
});

test('header account menu destinations resolve to settings routes that exist', () => {
  const menu = read('components/navigation/ProfileMenu.tsx');
  const hrefs = [...menu.matchAll(/href: '([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(hrefs, [
    '/dashboard/settings',
    '/dashboard/settings/security',
    '/dashboard/settings/appearance',
    '/dashboard/support',
  ]);
  for (const href of hrefs)
    assert.ok(existsSync(resolve(root, `app${href}/page.tsx`)), `${href} has no page`);
  const shell = read('components/settings/SettingsShell.tsx');
  assert.match(shell, /\['Help & Support', '\/dashboard\/settings\/support'\]/);
  assert.match(shell, /href="\/dashboard\/settings" className="settings-back"/);
});

test('appearance uses the shared ThemeSwitcher and describes the neptlium-theme preference', () => {
  const page = settingsPage('appearance');
  const switcher = read('components/navigation/ThemeSwitcher.tsx');
  assert.match(page, /<ThemeSwitcher \/>/);
  assert.match(page, /<ThemeStatus \/>/);
  assert.match(page, /neptlium-theme/);
  assert.match(switcher, /\['dark', Moon, 'Dark'/);
  assert.match(switcher, /\['light', Sun, 'Light'/);
  assert.match(switcher, /\['system', Laptop, 'System'/);
  assert.match(switcher, /preference, resolved/);
  assert.doesNotMatch(switcher, /localStorage|matchMedia|document\.documentElement/);
});

test('security offers only supported controls and is truthful about two-step verification', () => {
  const security = settingsPage('security');
  const mfa = read('app/dashboard/settings/MfaEnrollment.tsx');
  assert.match(security, /<ChangePasswordForm \/>/);
  assert.match(security, /<SessionControls /);
  assert.match(security, /<MfaEnrollment \/>/);
  assert.match(security, /individual devices isn’t available yet/);
  assert.match(mfa, /Not available yet/);
  assert.doesNotMatch(mfa, /mfa\.|enroll\(|<form|<input|Supabase/);
});

test('unavailable settings render no controls and claim no saved data or charges', () => {
  for (const name of ['addresses', 'payment-methods', 'notifications']) {
    const page = settingsPage(name);
    assert.doesNotMatch(page, /<form|<input|<button|Switch|Checkbox/, name);
  }
  const payments = settingsPage('payment-methods');
  assert.match(payments, /nothing is charged from this page/);
  assert.match(payments, /href="\/dashboard\/deposit"/);
  assert.match(settingsPage('addresses'), /nothing to show or edit/);
});

test('verification never implies an outcome through iconography or account standing', () => {
  const panel = read('components/settings/IdentityVerificationPanel.tsx');
  assert.doesNotMatch(panel, /ShieldCheck|BadgeCheck|CircleCheck/);
  assert.match(panel, /view\.status \? <Badge/);
});

test('settings customer copy does not name providers', () => {
  for (const name of [
    'account',
    'addresses',
    'appearance',
    'notifications',
    'payment-methods',
    'privacy',
    'profile',
    'security',
    'support',
    'verification',
  ])
    assert.doesNotMatch(settingsPage(name), /\b(?:Stripe|Circle|Alchemy|Supabase|Persona)\b/, name);
});

test('privacy and support pages stay inside settings with real destinations', () => {
  const privacy = settingsPage('privacy');
  const support = settingsPage('support');
  assert.match(privacy, /<SettingsShell/);
  assert.match(privacy, /neptlium-theme/);
  assert.match(privacy, /aren’t available in settings/);
  assert.match(support, /<SettingsShell/);
  assert.match(support, /href="\/dashboard\/support"/);
  assert.match(support, /support@neptlium\.com/);
  assert.doesNotMatch(support, /redirect\(/);
  assert.match(read('../web/lib/content/legal.ts'), /SUPPORT_EMAIL = 'support@neptlium\.com'/);
});
