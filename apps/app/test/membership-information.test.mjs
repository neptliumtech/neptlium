import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = resolve(import.meta.dirname, '..');
const nativeRequire = createRequire(import.meta.url);
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const pagePath = 'app/dashboard/membership/page.tsx';
const catalogPath = 'lib/membership/catalog.ts';

// Execute the real page source with in-process UI fixtures only. No network, provider or API access.
function load(file, mocks) {
  const path = resolve(root, file);
  const source = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const resolveSource = (base) => [`${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(resolve(root, candidate)));
  const require = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('@/')) return load(resolveSource(name.slice(2)), mocks);
    if (name.startsWith('.')) return load(resolveSource(resolve(dirname(path), name).slice(root.length + 1)), mocks);
    return nativeRequire(name);
  };
  new Function('require', 'module', 'exports', source)(require, module, module.exports);
  return module.exports;
}

const mocks = {
  '@neptlium/ui': { Badge: ({ children }) => React.createElement('span', { 'data-badge': '' }, children) },
  './SettingsNavLink': { SettingsNavLink: ({ href, children }) => React.createElement('a', { href }, children) },
};

function renderPage() {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = (...args) => {
    calls.push(args);
    throw new Error('membership page must not make network calls');
  };
  try {
    const { default: MembershipPage } = load(pagePath, mocks);
    return { markup: renderToStaticMarkup(React.createElement(MembershipPage)), calls };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test('membership catalog lists the NXN-COM-001 tiers and prices exactly', () => {
  const { membershipTiers } = load(catalogPath, {});
  assert.deepEqual(
    membershipTiers.map(({ name, price, period }) => [name, price, period]),
    [
      ['Essential', 'Free', 'No payment required'],
      ['Premium', '$600', 'per year'],
      ['Private', '$1,500', 'per year'],
      ['Signature', '$2,500', 'per year'],
      ['Institutional', 'Custom', 'Agreed directly with Neptlium'],
    ],
  );
  assert.ok(membershipTiers.every((tier) => Object.keys(tier).sort().join() === 'id,name,period,price'), 'tiers carry no benefit claims');
});

test('membership status stays unavailable instead of inferring a tier', () => {
  const { markup } = renderPage();
  assert.match(markup, /Membership status not available/);
  assert.match(markup, /no tier is shown or\s+assumed for yours/);
  assert.doesNotMatch(markup, /your (current )?(tier|plan) is|you are on/i);
});

test('every upgrade action is disabled and truthfully labelled', () => {
  const { markup } = renderPage();
  const buttons = markup.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];
  assert.equal(buttons.length, 5);
  for (const [button, tier] of buttons.map((b, i) => [b, ['Essential', 'Premium', 'Private', 'Signature', 'Institutional'][i]])) {
    assert.match(button, /\sdisabled=""/);
    assert.match(button, /type="button"/);
    assert.match(button, new RegExp(`${tier}, </span>Not available yet</button>$`));
  }
  assert.match(markup, /Membership is not yet available to purchase, and no payment is\s+taken/);
  assert.match(markup, /Tier benefits are not listed here yet/);
});

test('membership makes no live billing call and offers no checkout', () => {
  const { markup, calls } = renderPage();
  assert.equal(calls.length, 0);
  assert.doesNotMatch(markup, /<form|action=|checkout|stripe|billing portal/i);

  const sources = [read(pagePath), read(catalogPath)];
  for (const source of sources) {
    assert.doesNotMatch(source, /stripe|checkout|fetch\(|apiRequest|lib\/api|createClient|supabase|\.from\(|'use server'|subscriptions/i);
  }
  assert.doesNotMatch(read(catalogPath), /^import /m);
  assert.deepEqual(readdirSync(resolve(root, 'app/dashboard/membership')), ['page.tsx'], 'no route handler or server action');
});

test('membership is reachable from Settings and the header search', () => {
  assert.match(read('components/settings/SettingsShell.tsx'), /\['Membership', '\/dashboard\/membership'\]/);
  assert.match(
    read('components/navigation/dashboardCommandItems.tsx'),
    /label: 'Membership', href: '\/dashboard\/membership', minRole: 'user', group: 'Settings'/,
  );
  assert.match(read('components/navigation/WorkspaceTitle.tsx'), /\['\/dashboard\/membership', 'Membership'\]/);
  assert.match(read('app/(auth)/auth-utils.ts'), /'\/dashboard\/membership',/);
});
