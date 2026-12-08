import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const menu = read('components/navigation/ProfileMenu.tsx');
const shell = read('components/settings/SettingsShell.tsx');
const verificationRoute = '/dashboard/settings/verification';

test('account menu routes to the settings hub and signs out through Supabase', () => {
  assert.match(menu, /href: '\/dashboard\/settings'/);
  assert.match(menu, /triggerLabel="Account and settings"/);
  assert.match(menu, /<AccountSignOut /);
});

test('identity verification remains discoverable through settings without implying an outcome', () => {
  assert.match(shell, new RegExp(`\\['Verification', '${verificationRoute}'\\]`));
  assert.doesNotMatch(menu, /not verified|unverified/i);
});

test('settings hub retains sign out, appearance and support', () => {
  const settingsIndex = read('app/dashboard/settings/page.tsx');
  const signOut = read('components/settings/AccountSignOut.tsx');
  assert.match(settingsIndex, /<AccountSignOut \/>/);
  assert.match(signOut, /onClick=\{signOut\}/);
  assert.match(signOut, /supabase\.auth\.signOut\(\)/);
  assert.ok(shell.includes("'/dashboard/settings/appearance'"));
  assert.ok(shell.includes("'/dashboard/settings/support'"));
});

test('verification is listed in settings navigation on every settings page and the index', () => {
  assert.match(shell, new RegExp(`\\['Verification', '${verificationRoute}'\\]`));
  assert.match(shell, /settingsSections\.map[\s\S]*?section\.destinations\.map/);
  assert.match(read('app/dashboard/settings/page.tsx'), /settingsSections\.map[\s\S]*?section\.destinations\.map/);
  assert.match(read('app/dashboard/settings/profile/page.tsx'), /<SettingsShell/);
});

test('settings index keeps every destination removed from the compact hub', () => {
  for (const href of [
    '/dashboard/settings/account',
    verificationRoute,
    '/dashboard/settings/addresses',
    '/dashboard/settings/payment-methods',
    '/dashboard/settings/appearance',
    '/dashboard/settings/notifications',
    '/dashboard/settings/privacy',
    '/dashboard/settings/support',
  ]) {
    assert.ok(shell.includes(`'${href}'`), `settings navigation is missing ${href}`);
  }
});


test('settings detail navigation exposes the current page and visible keyboard focus', () => {
  const navLink = read('components/settings/SettingsNavLink.tsx');
  const styles = read('app/global.css');
  assert.match(shell, /<SettingsNavLink key={href} href={href}>/);
  assert.match(navLink, /aria-current={pathname === href \? 'page' : undefined}/);
  assert.match(styles, /settings-navigation a\[aria-current='page'\]/);
  assert.match(styles, /settings-navigation a:focus-visible\{outline:2px/);
});
