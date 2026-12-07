import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

// Renders the recomposed Wealth pages against bootstrap snapshots for each
// balance and portfolio state, so presentation is checked as markup rather
// than as source strings.
const root = resolve(import.meta.dirname, '..');
const native = createRequire(import.meta.url);

function load(path, mocks = {}) {
  const source = ts.transpileModule(readFileSync(path, 'utf8'), {
    fileName: path,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source)(
    (name) => (name in mocks ? mocks[name] : native(name)),
    module,
    module.exports,
  );
  return module.exports;
}

const product = (file) => resolve(root, 'components/product', file);
const link = ({ href, children, ...props }) => React.createElement('a', { href, ...props }, children);
const nextLink = { __esModule: true, default: link };
const ui = {
  Badge: ({ children }) => React.createElement('span', { 'data-badge': '' }, children),
  Button: ({ children, loading: _loading, variant: _variant, size: _size, ...props }) =>
    React.createElement('button', props, children),
};
const shared = {
  'next/link': nextLink,
  './WealthLayout': load(product('WealthLayout.tsx'), { 'next/link': nextLink }),
  './ProductState': load(product('ProductState.tsx'), { '@neptlium/ui': ui }),
  './customer-state': load(product('customer-state.ts')),
  './capital-balance': load(product('capital-balance.ts')),
};

let current;
const bootstrap = { useProductBootstrap: () => ({ snapshot: current }) };
const experience = load(product('OperatingExperience.tsx'), {
  ...shared,
  './ProductBootstrapProvider': bootstrap,
});
const records = load(product('RecordExperiences.tsx'), {
  ...shared,
  './ProductBootstrapProvider': bootstrap,
  '@/app/dashboard/documents/DownloadButton': { DownloadButton: () => null },
  '@/app/dashboard/notifications/NotificationItem': { NotificationItem: () => null },
  '@/app/dashboard/notifications/MarkAllReadButton': {
    MarkAllReadButton: () => React.createElement('button', {}, 'Mark all as read'),
  },
});

const ready = (data) => ({ state: 'READY', data });
const failed = (reason) => ({ state: 'UNAVAILABLE', reason });
const unavailable = (reason) => ({ state: 'UNAVAILABLE', reason });

const balances = {
  ZERO: ready({
    contract_version: 2,
    state: 'ZERO',
    source: 'NEPTLIUM_CANONICAL_LEDGER',
    reporting: { currency: 'USD', decimals: 2, total_minor: '0', valuation: 'ZERO_LEDGER' },
    balances: [],
  }),
  NOT_INITIALIZED: ready({
    contract_version: 2,
    state: 'NOT_INITIALIZED',
    source: 'NEPTLIUM_CANONICAL_LEDGER',
    balances: [],
  }),
  UNAVAILABLE: failed('canonical_balances_unavailable'),
};

// The local API answers portfolio reads with structural UNAVAILABLE states.
const structuralPortfolio = ready({
  value: unavailable('canonical_portfolio_value_unavailable'),
  positions: unavailable('canonical_positions_unavailable'),
  performance: unavailable('canonical_reporting_history_unavailable'),
});
const emptyPortfolio = ready({
  value: { state: 'EMPTY' },
  positions: { state: 'EMPTY' },
  performance: { state: 'EMPTY' },
});

function snapshot(overrides = {}) {
  return {
    account: { id: 'u1', email: 'qa@example.com', fullName: null, displayName: null, complianceStatus: null, role: 'investor' },
    settings: failed('projection_unavailable'),
    overview: failed('projection_unavailable'),
    balances: ready([]),
    balanceSummary: balances.NOT_INITIALIZED,
    fundingCapabilities: ready([
      { code: 'USDC_BASE', asset: 'USDC', network: 'BASE', state: 'DISABLED' },
      { code: 'BTC_BITCOIN', asset: 'BTC', network: 'BITCOIN', state: 'NOT_CONFIGURED' },
    ]),
    fundingActivity: ready([]),
    transferCapabilities: ready([]),
    destinations: ready([]),
    transfers: ready([]),
    portfolio: structuralPortfolio,
    allocation: ready({
      observed: unavailable('canonical_allocation_observation_unavailable'),
      modeled: { state: 'EMPTY' },
      authorized: { state: 'EMPTY' },
      executed: { state: 'EMPTY' },
      reconciled: { state: 'EMPTY' },
    }),
    activity: ready({ state: 'EMPTY', data: [], total: 0, assets: [], networks: [], next_offset: null }),
    notifications: ready([]),
    documents: ready([]),
    asOf: new Date().toISOString(),
    ...overrides,
  };
}

function render(component, overrides) {
  current = snapshot(overrides);
  return renderToStaticMarkup(React.createElement(component));
}

const strip = (html) => html.slice(html.indexOf('class="wx-position'), html.indexOf('</section>', html.indexOf('class="wx-position')));
const badges = (html) => (html.match(/data-badge=""/g) ?? []).length;

test('Capital shows a recorded zero as currency zero and nothing else as zero', () => {
  const zero = render(experience.CapitalExperience, { balanceSummary: balances.ZERO });
  assert.equal((strip(zero).match(/\$0\.00/g) ?? []).length, 4);

  for (const state of ['NOT_INITIALIZED', 'UNAVAILABLE']) {
    const html = render(experience.CapitalExperience, { balanceSummary: balances[state] });
    assert.doesNotMatch(html, /\$0|0\.00/, state);
    for (const label of ['Available', 'Reserved', 'Pending'])
      assert.match(strip(html), new RegExp(`aria-label="${label} not available"`), state);
  }
});

test('Capital figure strip uses one footnote instead of a badge per figure', () => {
  const notInitialized = render(experience.CapitalExperience, { balanceSummary: balances.NOT_INITIALIZED });
  assert.equal(badges(strip(notInitialized)), 0);
  assert.match(notInitialized, /No balance recorded yet/);
  assert.match(strip(notInitialized), /Balance figures appear once a balance is recorded\. Transfer and withdrawal are not currently available for this account\./);

  const failedLoad = render(experience.CapitalExperience, { balanceSummary: balances.UNAVAILABLE });
  assert.equal(badges(strip(failedLoad)), 0);
  assert.match(failedLoad, /temporarily unavailable/);
  assert.match(strip(failedLoad), /Balances could not be loaded/);
  assert.doesNotMatch(failedLoad, /No balance recorded yet/);
});

test('Capital funding methods state unavailability once and keep movement disabled', () => {
  const html = render(experience.CapitalExperience);
  assert.equal(badges(html), 0);
  assert.equal((html.match(/None of these funding methods is available/g) ?? []).length, 1);
  assert.match(html, /<button[^>]*aria-label="Transfer, not available yet"[^>]*disabled=""/);
  assert.match(html, /<button[^>]*aria-label="Withdraw, not available yet"[^>]*disabled=""/);

  const enabled = render(experience.CapitalExperience, {
    fundingCapabilities: ready([
      { code: 'USDC_BASE', asset: 'USDC', network: 'BASE', state: 'ENABLED' },
      { code: 'BTC_BITCOIN', asset: 'BTC', network: 'BITCOIN', state: 'DISABLED' },
    ]),
  });
  assert.equal(badges(enabled), 1);
  assert.match(enabled, /Not available/);
  assert.doesNotMatch(enabled, /None of these funding methods is available/);

  const unknown = render(experience.CapitalExperience, {
    fundingCapabilities: failed('funding_capability_unavailable'),
  });
  assert.match(unknown, /Funding methods unavailable/);
  assert.doesNotMatch(unknown, /None of these funding methods is available/);
});

test('Portfolio separates structural API unavailability, empty records and load failure', () => {
  const structural = render(experience.PortfolioExperience);
  assert.equal(badges(strip(structural)), 0);
  assert.match(structural, /Positions not available yet/);
  assert.match(structural, /Performance not available yet/);
  assert.match(structural, /Your portfolio value will appear once investments are recorded/);
  assert.match(strip(structural), /Return and positions appear once verified valuations and positions are recorded/);
  assert.match(strip(structural), /aria-label="Positions not available"/);

  const empty = render(experience.PortfolioExperience, { portfolio: emptyPortfolio });
  assert.match(empty, /No investments yet/);
  assert.match(strip(empty), /<dd><span class="op-value-compact tabular-nums">None<\/span><\/dd>/);
  assert.match(empty, /No performance history yet/);

  const failedLoad = render(experience.PortfolioExperience, { portfolio: failed('projection_unavailable') });
  assert.match(failedLoad, /Your investments could not be loaded/);
  assert.match(failedLoad, /Performance unavailable/);
  assert.match(failedLoad, /Your portfolio value is not available to display right now/);
  assert.match(strip(failedLoad), /Portfolio information could not be loaded/);
  assert.doesNotMatch(failedLoad, /Positions not available yet/);

  for (const html of [structural, empty, failedLoad]) assert.doesNotMatch(html, /\$0|0\.00/);
});

test('Portfolio shows available capital only from the canonical balance', () => {
  const zero = render(experience.PortfolioExperience, { balanceSummary: balances.ZERO });
  assert.match(strip(zero), /Available capital<\/dt><dd><span class="op-value-compact tabular-nums">\$0\.00/);
  const failedBalance = render(experience.PortfolioExperience, { balanceSummary: balances.UNAVAILABLE });
  assert.match(strip(failedBalance), /aria-label="Available capital not available"/);
  assert.match(strip(failedBalance), /Available capital could not be loaded/);
});

test('Activity counts come only from loaded projections', () => {
  const loaded = render(experience.ActivityExperience);
  assert.match(strip(loaded), /Recorded entries<\/dt><dd><span class="op-value-compact tabular-nums">0</);
  const failedLoad = render(experience.ActivityExperience, { activity: failed('projection_unavailable') });
  assert.match(strip(failedLoad), /aria-label="Recorded entries not available"/);
  assert.match(strip(failedLoad), /Some activity could not be loaded/);
});

test('Invest and Allocation present one footnote and no fabricated inventory', () => {
  const invest = render(experience.InvestExperience);
  assert.equal(badges(strip(invest)), 0);
  assert.match(invest, /No investments are currently available/);
  assert.match(invest, /href="\/dashboard\/listings"/);
  const allocation = render(experience.AllocationExperience);
  assert.equal(badges(allocation), 0);
  assert.match(allocation, /Allocation information is not currently available for this account/);
  assert.match(strip(allocation), /Weights are never inferred without verified positions and valuation/);
});

test('Documents and Notifications distinguish an empty record from a failed load', () => {
  const empty = render(records.DocumentsExperience);
  assert.match(strip(empty), /Files<\/dt><dd><span class="op-value-compact tabular-nums">0</);
  assert.match(empty, /No documents yet/);
  const failedDocs = render(records.DocumentsExperience, { documents: failed('document_projection_unavailable') });
  assert.match(strip(failedDocs), /aria-label="Files not available"/);
  assert.match(failedDocs, /Documents unavailable/);
  assert.doesNotMatch(failedDocs, /No documents yet/);

  const unread = render(records.NotificationsExperience, {
    notifications: ready([
      { id: 'n1', category: 'system', title: 'Welcome', body: null, readAt: null, createdAt: new Date().toISOString() },
    ]),
  });
  assert.match(strip(unread), /Unread<\/dt><dd><span class="op-value-compact tabular-nums">1</);
  assert.match(unread, /Mark all as read/);
  const failedNotes = render(records.NotificationsExperience, { notifications: failed('notification_projection_unavailable') });
  assert.match(strip(failedNotes), /aria-label="Unread not available"/);
  assert.match(failedNotes, /Notifications unavailable/);
  assert.doesNotMatch(failedNotes, /Mark all as read/);
});
