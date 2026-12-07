import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const nativeRequire = createRequire(import.meta.url);
const sourceFile = (base) =>
  existsSync(resolve(root, `${base}.ts`)) ? `${base}.ts` : `${base}.tsx`;

// Executes real source with in-process fixtures. No provider or network requests.
function load(file, mocks = {}) {
  const path = resolve(root, file);
  const output = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  const require = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('@/')) return load(sourceFile(name.slice(2)), mocks);
    if (name.startsWith('.'))
      return load(sourceFile(resolve(dirname(path), name).slice(root.length + 1)), mocks);
    return nativeRequire(name);
  };
  new Function('require', 'module', 'exports', output)(require, module, module.exports);
  return module.exports;
}

const ui = {
  Button: ({ href, children, loading: _loading, ...props }) =>
    href
      ? React.createElement('a', { href }, children)
      : React.createElement('button', props, children),
  Field: ({ children }) => React.createElement('div', {}, children),
  FieldHint: ({ children, ...props }) => React.createElement('p', props, children),
  Input: (props) => React.createElement('input', props),
  Label: ({ children, ...props }) => React.createElement('label', props, children),
};

function renderForm(mode, presetState = {}) {
  let index = 0;
  const fakeReact = {
    ...React,
    useEffect: () => {},
    useState: (initial) => {
      const value = Object.hasOwn(presetState, index) ? presetState[index] : initial;
      index++;
      return [value, () => {}];
    },
  };
  const { SupabaseAuthForm } = load('app/(auth)/components/SupabaseAuthForm.tsx', {
    react: fakeReact,
    '@neptlium/ui': ui,
    'next/navigation': { useRouter: () => ({ replace() {}, refresh() {} }) },
    'next/link': {
      __esModule: true,
      default: ({ href, children, className }) =>
        React.createElement('a', { href, className }, children),
    },
    '@neptlium/lib/supabase/browser': {
      createSupabaseBrowserClient: () => {
        throw new Error('render must not create the auth client');
      },
    },
  });
  return (props = {}) =>
    renderToStaticMarkup(SupabaseAuthForm({ mode, returnTo: '/dashboard', ...props }));
}

test('entry notices map only App-issued link codes to customer-safe copy', () => {
  const { entryNotice } = load('app/(auth)/auth-utils.ts');
  assert.match(entryNotice({ error: 'auth_callback_failed' }), /invalid or has expired/);
  assert.match(entryNotice(new URLSearchParams('error=missing_auth_code')), /incomplete/);
  for (const params of [
    {},
    { error: '' },
    { error: 'Raw provider <b>message</b>' },
    { error: ['auth_callback_failed', 'auth_callback_failed'] },
    { error: 'constructor' },
    { error: '__proto__' },
    { error: 'toString' },
  ]) {
    assert.equal(entryNotice(params), null, JSON.stringify(params));
  }
});

test('entry pages pass the validated notice without changing the return destination', async () => {
  const { resolveReturnDestination } = load('app/(auth)/auth-utils.ts');
  for (const mode of ['sign-in', 'sign-up']) {
    const page = load(`app/auth/${mode}/page.tsx`, {
      '@/app/(auth)/components/AuthShell': { AuthShell: ({ children }) => children },
      '@/app/(auth)/components/SupabaseAuthForm': { SupabaseAuthForm: 'fixture-form' },
    }).default;
    const params = { next: '/dashboard/activity', error: 'auth_callback_failed' };
    const tree = await page({ searchParams: Promise.resolve(params) });
    assert.equal(tree.props.children.props.mode, mode);
    assert.equal(tree.props.children.props.returnTo, resolveReturnDestination(params));
    assert.match(tree.props.children.props.notice, /invalid or has expired/);
  }
});

test('sign-in and sign-up declare credential autocomplete for password managers', () => {
  const signIn = renderForm('sign-in')();
  assert.match(signIn, /id="sign-in-email" type="email"[^>]*autoComplete="username"/);
  assert.match(signIn, /id="sign-in-password" type="password" autoComplete="current-password"/);
  assert.match(signIn, /href="\/forgot-password"/);

  const signUp = renderForm('sign-up')();
  assert.match(signUp, /id="sign-up-email" type="email"[^>]*autoComplete="email"/);
  assert.match(signUp, /id="sign-up-password" type="password" autoComplete="new-password"/);
  assert.match(signUp, /minLength="8"/i);
  assert.match(signUp, /aria-describedby="sign-up-password-hint"/);
  assert.match(signUp, /Use at least 8 characters/);
});

test('entry errors are announced and tied to the fields they describe', () => {
  const html = renderForm('sign-in', { 2: 'That email or password did not match.' })();
  assert.match(html, /id="entry-error" role="alert"/);
  assert.match(html, /id="entry-error"/);
  assert.equal(html.match(/aria-invalid="true"/g)?.length, 2);
  assert.equal(html.match(/aria-describedby="entry-error"/g)?.length, 2);

  const notice = renderForm('sign-in')({ notice: 'That email link is invalid or has expired.' });
  assert.match(notice, /role="alert"/);
  assert.match(notice, /That email link is invalid or has expired\./);
});

test('email confirmation state offers a one-time code, resend cooldown and a way back', () => {
  const html = renderForm('sign-up', { 6: 'person@example.test', 7: 42 })();
  assert.match(html, /Check your email/);
  assert.match(html, /p•••@example\.test/);
  assert.match(html, /autoComplete="one-time-code"/i);
  assert.match(html, /inputMode="numeric"/i);
  assert.match(html, /Resend email in 42s/);
  assert.match(html, /Change email/);
  assert.match(html, /href="\/forgot-password"/);
});

test('entry layout is one Wealth composition without the retired generic copy', () => {
  const frame = read('app/(auth)/components/EntryFrame.tsx');
  const shell = read('app/(auth)/components/AuthShell.tsx');
  const onboarding = read('app/onboarding/components/OnboardingShell.tsx');
  assert.match(frame, /aria-label="Neptlium Wealth"/);
  assert.match(frame, /<main id="entry-main"/);
  assert.match(shell, /<EntryFrame/);
  assert.match(onboarding, /<EntryFrame/);
  assert.match(onboarding, /onboardingSteps\.map/);
  assert.doesNotMatch(onboarding, /'Organization'|operating context|Account establishment/);

  const authDir = join(root, 'app/(auth)');
  const files = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
    );
  for (const file of files(authDir)) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /capital intelligence/i, file);
    assert.doesNotMatch(readFileSync(file, 'utf8'), /\u2014/, file);
  }
});

test('entry controls keep 44px targets', () => {
  const css = read('app/authenticated-product.css');
  for (const selector of [
    '.wx-entry-link',
    '.wx-legal a',
    '.wx-entry-list>li',
    '.wx-review>div',
    '.wx-consent',
  ]) {
    const rule = css.match(
      new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{([^}]*)\\}`),
    );
    assert.ok(rule, selector);
    assert.match(rule[1], /min-height:2\.75rem/, selector);
  }
  for (const path of [
    'app/(auth)/components/SupabaseAuthForm.tsx',
    'app/(auth)/components/PasswordRecoveryForms.tsx',
    'app/onboarding/OnboardingWizard.tsx',
  ]) {
    assert.doesNotMatch(read(path), /<Button(?![^>]*size="lg")[^>]*type="submit"/, path);
  }
  const field = read('../../packages/ui/src/components/Field.tsx');
  assert.match(field, /absolute inset-y-0 right-0 flex w-11/);
});

test('shared Button sizes keep their variant text color through class merging', () => {
  const uiRequire = createRequire(resolve(root, '../../packages/ui/package.json'));
  const { twMerge } = uiRequire('tailwind-merge');
  const button = read('../../packages/ui/src/components/Button.tsx');
  const base = button.match(/cva\(\n\s+'([^']+)'/)[1];
  for (const size of ['sm', 'lg']) {
    const classes = button.match(new RegExp(`${size}: '([^']+)'`))[1];
    const merged = twMerge(base, 'text-accent-primary-foreground', classes).split(' ');
    assert.ok(merged.includes('text-accent-primary-foreground'), size);
    assert.ok(
      merged.some((name) => name.startsWith('text-[length:')),
      size,
    );
  }
});
