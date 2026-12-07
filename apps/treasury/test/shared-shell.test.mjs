import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const dashboard = read('app/dashboard/[[...section]]/page.tsx');
const navigation = read('app/dashboard/navigation.tsx');
const mobile = read('app/dashboard/mobile-navigation.tsx');
const css = read('app/global.css');

test('Treasury composes the shared shell primitives instead of a local shell', () => {
  assert.match(
    dashboard,
    /import \{[^}]*AccountMenu[^}]*AppShell[^}]*CommandPalette[^}]*Sidebar[^}]*\} from '@neptlium\/ui'/,
  );
  assert.match(dashboard, /<AppShell\b/);
  assert.match(dashboard, /<Sidebar items=\{treasuryNavItems\} \/>/);
  assert.match(dashboard, /<CommandPalette items=\{treasuryCommandItems\}/);
  assert.match(dashboard, /<AccountMenu\b/);
  assert.doesNotMatch(dashboard, /treasury-sidebar|treasury-topbar|treasury-shell/);
  assert.doesNotMatch(css, /\.treasury-sidebar|\.treasury-topbar|\.treasury-shell\b/);
  // The shared primitives are Tailwind-authored, so Treasury must compile the shared UI sources.
  assert.match(css, /@import 'tailwindcss';/);
  assert.match(css, /@source "\.\.\/\.\.\/\.\.\/packages\/ui\/src";/);
});

test('Treasury search and account destinations are existing Treasury routes only', () => {
  const hrefs = [...navigation.matchAll(/href: '([^']+)'/g)].map(([, href]) => href);
  assert.ok(hrefs.length >= 8);
  for (const href of hrefs)
    assert.match(
      href,
      /^\/(dashboard(\/(treasury|investments|allocations|operations|authority|records))?|onboarding)$/,
    );
  assert.doesNotMatch(navigation, /notifications|settings|\/api\/|fetch\(/);
  assert.doesNotMatch(dashboard, /NotificationsLink|\/dashboard\/notifications/);
});

test('Treasury header keeps authority state explicit and identity separate from authority', () => {
  assert.match(dashboard, /Organization authority unavailable/);
  assert.match(dashboard, /context="Neptlium Treasury"/);
  assert.match(dashboard, /footer=\{<SignOutButton \/>\}/);
  assert.match(dashboard, /it grants no organization or Treasury authority/);
  assert.doesNotMatch(dashboard, /user_metadata|app_metadata|resolveRole/);
});

test('Treasury mobile navigation keeps its institutional destinations and More grouping', () => {
  assert.match(mobile, /aria-label="Institutional mobile navigation"/);
  assert.match(navigation, /sections: \['records', 'investments', 'allocations'\]/);
  for (const label of ['Overview', 'Treasury', 'Operations', 'Authority']) {
    assert.match(navigation, new RegExp(`label: '${label}'`));
  }
  assert.match(css, /@media \(min-width: 1024px\) \{\s*\.treasury-mobile \{\s*display: none;/);
});
