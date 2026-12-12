import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const header = readFileSync(new URL('../components/site-header.tsx', import.meta.url), 'utf8');
const mobile = readFileSync(
  new URL('../components/mobile-navigation.tsx', import.meta.url),
  'utf8',
);
const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const navigation = readFileSync(new URL('../components/navigation.module.css', import.meta.url), 'utf8');

test('mobile navigation is portaled outside the header stacking context', () => {
  assert.match(header, /import \{ createPortal \} from 'react-dom'/);
  assert.match(
    header,
    /mounted && mobileOpen[\s\S]*createPortal\([\s\S]*<MobileNavigation[\s\S]*document\.body/,
  );
  assert.match(mobile, /role="dialog"/);
  assert.match(mobile, /aria-modal="true"/);
  assert.match(mobile, /document\.body\.style\.overflow = 'hidden'/);
  assert.match(mobile, /triggerRef\.current\?\.focus\(\)/);
});

test('mobile navigation owns an opaque editorial viewport', () => {
  assert.doesNotMatch(layout, /mobile-navigation-fix\.css/);
  assert.match(css, /\.mobile-command-wrap/);
  assert.match(css, /\.mobile-command-nav/);
});

test('mobile menu exposes canonical product discovery and direct account actions', () => {
  assert.match(mobile, /NAVIGATION\.map/);
  assert.match(mobile, /className=\{`mobile-nav-grid /);
  assert.match(mobile, /href=\{SITE\.personalSignInUrl\}>Sign in/);
  // Account creation is the primary conversion at the end of the sheet; the head stays brand and close only.
  assert.doesNotMatch(mobile, /mobile-masthead-entry/);
  assert.match(mobile, /href=\{SITE\.personalSignUpUrl\}>Get started/);
  assert.match(mobile, /mobile-nav-back/);
  assert.match(mobile, /href="\/contact"[^>]*>Contact us/);
  assert.match(mobile, /backRef\.current\?\.focus\(\)/);
  assert.match(mobile, /setActiveSection/);
  assert.doesNotMatch(mobile, /Socials/);
  assert.doesNotMatch(mobile, /Open Neptlium Treasury/);
  assert.doesNotMatch(mobile, /aria-expanded/);
});

test('mobile navigation preserves visible acquisition and accessible targets', () => {
  // The masthead follows the --header-marketing token; header actions keep 44px targets.
  assert.match(navigation, /\.header\.header \{ height: var\(--header-marketing\); \}/);
  assert.match(navigation, /\.headerEntry \{\s*min-height: 2\.75rem !important;/);
  assert.match(navigation, /\.menuTrigger \{ width: 2\.75rem; height: 2\.75rem; \}/);
  assert.match(navigation, /\.rootList > button \{[^}]*min-height: 3\.5rem;/);
  assert.match(navigation, /prefers-reduced-motion: reduce/);
  assert.match(header, /elite-header-entry \$\{nav\.headerEntry\}`\} href=\{SITE\.personalSignUpUrl\}>Get started/);
  assert.match(css, /var\(--color-accent-primary\)/);
});
