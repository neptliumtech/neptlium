import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityDecimals,
  activityAmount,
  capitalBalanceView,
  fundingControls,
  formatReportingMinor,
  governedDecimals,
} from '../components/product/capital-balance.ts';

const zeroReporting = { currency: 'USD', decimals: 2, total_minor: '0', valuation: 'ZERO_LEDGER' };
const ready = (data) => ({ state: 'READY', data });
const response = (overrides = {}) => ({
  contract_version: 2,
  source: 'NEPTLIUM_CANONICAL_LEDGER',
  balances: [],
  ...overrides,
});
const usdc = (overrides = {}) => ({
  asset: 'USDC',
  network: 'BASE',
  decimals: 6,
  atomic_precision: 6,
  total_atomic: '0',
  available_atomic: '0',
  reserved_atomic: '0',
  pending_atomic: '0',
  restricted_atomic: '0',
  ...overrides,
});

test('an initialized zero ledger is displayed as $0.00', () => {
  assert.deepEqual(
    capitalBalanceView(ready(response({ state: 'ZERO', reporting: zeroReporting }))),
    { kind: 'ZERO', display: '$0.00' },
  );
  assert.deepEqual(
    capitalBalanceView(
      ready(response({ state: 'ZERO', reporting: zeroReporting, balances: [usdc()] })),
    ),
    { kind: 'ZERO', display: '$0.00' },
  );
});

test('a failed or unavailable balance read is never zero', () => {
  assert.deepEqual(
    capitalBalanceView({ state: 'UNAVAILABLE', reason: 'canonical_balances_unavailable' }),
    { kind: 'UNAVAILABLE' },
  );
});

test('an uninitialized account and the version 1 EMPTY shape are not zero', () => {
  assert.deepEqual(capitalBalanceView(ready(response({ state: 'NOT_INITIALIZED' }))), {
    kind: 'NOT_INITIALIZED',
  });
  assert.deepEqual(
    capitalBalanceView(
      ready({ state: 'EMPTY', source: 'NEPTLIUM_CANONICAL_LEDGER', balances: [] }),
    ),
    { kind: 'NOT_INITIALIZED' },
  );
});

test('an inconsistent or unrecognised zero claim fails closed', () => {
  for (const data of [
    { state: 'ZERO', source: 'NEPTLIUM_CANONICAL_LEDGER', balances: [], reporting: zeroReporting },
    response({ state: 'ZERO' }),
    response({ state: 'ZERO', reporting: { ...zeroReporting, valuation: 'UNAVAILABLE' } }),
    response({ state: 'ZERO', reporting: { ...zeroReporting, total_minor: null } }),
    response({
      state: 'ZERO',
      reporting: zeroReporting,
      balances: [usdc({ available_atomic: '1', total_atomic: '1' })],
    }),
    response({ state: 'ZERO', reporting: { ...zeroReporting, currency: 'usd' } }),
    response({ state: 'ZERO', reporting: { ...zeroReporting, currency: ['USD'] } }),
    response({ state: 'NOT_INITIALIZED', balances: [usdc()] }),
    response({ state: 'VALUE' }),
    response({ state: 'SOMETHING_NEW' }),
  ]) {
    assert.deepEqual(
      capitalBalanceView(ready(data)),
      { kind: 'UNAVAILABLE' },
      JSON.stringify(data),
    );
  }
});

test('non-zero balances keep per-asset values and never produce a USD total', () => {
  const single = usdc({ total_atomic: '1500000', available_atomic: '1500000' });
  assert.deepEqual(capitalBalanceView(ready(response({ state: 'VALUE', balances: [single] }))), {
    kind: 'SINGLE',
    balance: single,
  });
  const view = capitalBalanceView(
    ready(response({ state: 'VALUE', balances: [single, usdc({ asset: 'ETH', decimals: 18 })] })),
  );
  assert.equal(view.kind, 'MULTIPLE');
  assert.equal('display' in view, false);
});

test('reporting minor units format exactly', () => {
  assert.equal(formatReportingMinor('0', 2, 'USD'), '$0.00');
  assert.equal(formatReportingMinor('5', 2, 'USD'), '$0.05');
  assert.equal(formatReportingMinor('123456789', 2, 'USD'), '$1,234,567.89');
  assert.equal(formatReportingMinor('0', 0, 'EUR'), 'EUR 0');
  assert.equal(formatReportingMinor('-1', 2, 'USD'), null);
  assert.equal(formatReportingMinor('1e3', 2, 'USD'), null);
  assert.equal(formatReportingMinor('0', 2, 'dollars'), null);
});

test('a malformed or inconsistent position cannot supply an available balance', () => {
  const exact = usdc({
    total_atomic: '9007199254740993',
    available_atomic: '9007199254740992',
    restricted_atomic: '1',
  });
  const value = response({ state: 'VALUE', balances: [exact] });
  assert.equal(capitalBalanceView(ready(value)).kind, 'SINGLE');
  for (const data of [
    { ...value, source: 'PROVIDER' },
    { ...value, balances: null },
    { ...value, balances: [null] },
    { ...value, balances: [usdc()] },
    { ...value, balances: [{ ...exact, total_atomic: '9007199254740992' }] },
    { ...value, balances: [{ ...exact, available_atomic: 9007199254740992 }] },
    { ...value, balances: [{ ...exact, reserved_atomic: '-1', pending_atomic: '1' }] },
    { ...value, balances: [{ ...exact, network: 1 }] },
    { ...value, balances: [{ ...exact, available_atomic: '1e3' }] },
  ])
    assert.equal(capitalBalanceView(ready(data)).kind, 'UNAVAILABLE');
});

test('an amount needs consistent precision for the governed balance', () => {
  assert.equal(governedDecimals(usdc()), 6);
  assert.equal(governedDecimals(usdc({ decimals: 0, atomic_precision: 0 })), 0);
  for (const decimals of [null, undefined, 1.2, -1, 1000, '6', 18])
    assert.equal(governedDecimals(usdc({ decimals })), null);
  assert.equal(governedDecimals(undefined), null);
});

test('recorded activity uses its own precision without a current balance', () => {
  assert.equal(activityDecimals({ decimals: 6, atomicPrecision: 6 }), 6);
  assert.equal(activityDecimals({ decimals: 0, atomicPrecision: 0 }), 0);
  for (const decimals of [null, undefined, 6.5, -1, 79, '6'])
    assert.equal(activityDecimals({ decimals, atomicPrecision: decimals }), null);
  assert.equal(activityDecimals({ decimals: 6, atomicPrecision: 18 }), null);
});

test('failed history preserves instruction recovery and prevents discarding a known intent', () => {
  const controls = fundingControls(true, true, false);
  assert.match(controls.guidance, /request or recover/);
  assert.equal(controls.continueDisabled, false);
  assert.equal(controls.newDisabled, true);
  assert.equal(fundingControls(false, true, false).newDisabled, false);
  for (const controls of [fundingControls(true, false, false), fundingControls(true, true, true)]) {
    assert.equal(controls.continueDisabled, true);
    assert.equal(controls.newDisabled, true);
  }
});

test('reject duplicate normalized movement positions in either order', () => {
  const a = usdc({ network: 'base-mainnet', available_atomic: '1', total_atomic: '1' });
  const b = usdc({ network: 'BASE_MAINNET', available_atomic: '2', total_atomic: '2' });
  for (const balances of [[a, b], [b, a]]) {
    const data = response({ state: 'VALUE', balances });
    assert.equal(capitalBalanceView(ready(data)).kind, 'UNAVAILABLE');
  }
});

test('missing, invalid and exact atomic values remain distinct', () => {
  assert.equal(activityAmount(null), null);
  assert.equal(activityAmount(9007199254740992), undefined);
  assert.equal(activityAmount('9007199254740993'), '9007199254740993');
});

test('unsupported versions never supply movement availability', () => {
  const balances = [usdc({ total_atomic: '1000', available_atomic: '1000' })];
  for (const contract_version of [3, 0, null, '2']) {
    const data = response({ state: 'VALUE', balances, contract_version });
    assert.equal(capitalBalanceView(ready(data)).kind, 'UNAVAILABLE');
  }
  assert.equal(capitalBalanceView(ready(response({ state: 'EMPTY' }))).kind, 'UNAVAILABLE');
});
