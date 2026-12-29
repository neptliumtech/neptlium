import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { projectRuntimeTokens } from '../../../scripts/sync-nxs-runtime-tokens.mjs';
import { assertBuiltNxs, fontFiles, surfaces } from '../../../scripts/verify-nxs-built-css.mjs';
import { MOTION_DURATION, MOTION_EASE } from '../../../packages/ui/src/theme/motion.ts';

const root = resolve(import.meta.dirname, '../../..');
const text = file => readFileSync(resolve(root, file), 'utf8');
const bytes = file => readFileSync(resolve(root, file));
const canonical = text('packages/ui/src/styles/tokens.css');
const runtime = text('packages/ui/src/styles/tokens.runtime.css');
const fonts = text('packages/ui/src/styles/fonts.css');

test('plain-CSS runtime is a deterministic projection, not an independent palette', () => {
  assert.equal(runtime, projectRuntimeTokens(canonical));
  assert.doesNotMatch(runtime, /^\s*@theme\b/m);
  assert.match(runtime, /^:root\s*\{/m);
  assert.match(runtime, /html\[data-theme='light'\]/);
  assert.match(runtime, /prefers-reduced-motion: reduce/);
  for (const app of ['treasury', 'pay', 'docs', 'status']) {
    const css = text('apps/' + app + '/app/global.css');
    assert.match(css, /@neptlium\/ui\/styles\/tokens\.runtime\.css/);
    assert.doesNotMatch(css, /@neptlium\/ui\/styles\/tokens\.css/);
  }
  assert.match(canonical, /^@theme static\s*\{/m);
});

test('all seven app font distributions exactly match the pinned source and OFL notice', () => {
  for (const app of surfaces) {
    const css = text('apps/' + app + '/app/' + (app === 'web' ? 'globals.css' : 'global.css'));
    assert.match(css, /@neptlium\/ui\/styles\/fonts\.css/, app);
    for (const file of [...fontFiles, 'OFL.txt', 'README.md']) {
      assert.ok(bytes('apps/' + app + '/public/fonts/' + file).equals(bytes('apps/web/public/fonts/' + file)), app + '/' + file);
    }
  }
  assert.equal((fonts.match(/@font-face\s*\{/g) ?? []).length, 4);
  assert.doesNotMatch(fonts, /https?:\/\//);
  assert.match(canonical, /--font-geist:\s*'Neptlium Geist'/);
  assert.match(canonical, /--font-geist-mono:\s*'Neptlium Geist Mono'/);
});

test('the compiled CSS gate rejects the exact observed Treasury failure and absent assets', () => {
  assert.doesNotThrow(() => assertBuiltNxs(runtime + fonts, 'runtime fixture'));
  assert.throws(() => assertBuiltNxs(canonical + fonts, 'uncompiled fixture'), /uncompiled Tailwind/);
  assert.throws(() => assertBuiltNxs(runtime, 'missing font fixture'), /missing shared local Geist/);
  assert.throws(() => assertBuiltNxs(runtime.replaceAll('--color-border-focus:', '--removed-border-focus:') + fonts, 'missing token fixture'), /missing emitted declaration/);
});

test('Framer Motion numeric mirrors match canonical CSS seconds and both easing curves', () => {
  for (const [key, seconds] of Object.entries(MOTION_DURATION)) {
    const match = canonical.match(new RegExp('--motion-duration-' + key + ':\\s*(\\d+)ms'));
    assert.ok(match, key);
    assert.equal(seconds * 1000, Number(match[1]), key);
    assert.match(canonical, new RegExp('--motion-duration-' + key + ':\\s*1ms'));
  }
  for (const [key, cssName] of [['out', 'out'], ['inOut', 'in-out']]) {
    const match = canonical.match(new RegExp('--motion-ease-' + cssName + ':\\s*cubic-bezier\\(([^)]*)\\)'));
    assert.ok(match, key);
    assert.deepEqual(MOTION_EASE[key], match[1].split(',').map(Number), key);
  }
});

test('Treasury sign-in uses visible semantic control boundaries and focus', () => {
  const css = text('apps/treasury/app/global.css');
  assert.match(css, /\.treasury-auth-form input\s*\{[^}]*min-height:\s*46px[^}]*border:\s*1px solid var\(--color-text-muted\)/);
  assert.match(css, /\.treasury-auth-form input:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--color-border-focus\)/);
  assert.match(css, /\.treasury-auth-form button\s*\{[^}]*background:\s*var\(--color-accent-primary\)[^}]*color:\s*var\(--color-accent-primary-foreground\)/);
});

test('un-enhanced editorial content remains visible, with canonical motion timings', () => {
  const css = text('apps/web/app/globals.css');
  assert.match(css, /\.reveal\s*\{\s*opacity:\s*1;\s*transform:\s*none;/);
  assert.match(css, /\.reveal\s*\{[^}]*var\(--motion-duration-slow\) var\(--motion-ease-out\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
