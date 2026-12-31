import assert from 'node:assert/strict';
import test from 'node:test';
import {
  capitalBalanceView,
  capitalBreakdown,
  formatReportingMinor,
  governedDecimals,
  reviewMovementAmount,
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

test('restricted Capital never contributes to the pending share', () => {
  const balance = usdc({
    total_atomic: '100',
    available_atomic: '60',
    reserved_atomic: '10',
    pending_atomic: '5',
    restricted_atomic: '25',
  });
  assert.deepEqual(
    capitalBreakdown(balance).map(({ label, percent }) => [label, percent]),
    [
      ['Available', 60],
      ['Reserved', 10],
      ['Pending', 5],
      ['Restricted', 25],
    ],
  );
  assert.deepEqual(capitalBreakdown(usdc()), []);
  assert.deepEqual(capitalBreakdown({ ...balance, total_atomic: '90' }), []);
});

test('sub-tenth shares preserve evidence at either extreme beyond safe integer precision', () => {
  const balance = usdc({
    total_atomic: '9007199254740993',
    available_atomic: '9007199254740992',
    restricted_atomic: '1',
  });
  assert.deepEqual(
    capitalBreakdown(balance).map((part) => part.display),
    ['>99.9%', '0.0%', '0.0%', '<0.1%'],
  );
});

test('movement review checks only spendable units without rounding or coercing user input', () => {
  const balance = usdc({
    available_atomic: '9007199254740993',
    reserved_atomic: '20',
    total_atomic: '9007199254741013',
  });
  for (const value of [
    '-1',
    '+1',
    '1e2',
    '0',
    '0.000000',
    '1.2.3',
    '1.0000001',
    '1,5',
    '9007199254.740994',
  ]) {
    assert.equal(reviewMovementAmount(value, balance).kind, 'INVALID', value);
  }
  assert.equal(reviewMovementAmount('9007199254.740992', balance).remaining, '1');
  assert.equal(reviewMovementAmount('9007199254.740993', balance).remaining, '0');
  assert.equal(reviewMovementAmount('1', undefined).kind, 'UNKNOWN');
  assert.equal(reviewMovementAmount('1', { ...balance, decimals: null }).kind, 'UNKNOWN');
  assert.equal(reviewMovementAmount('1', usdc()).kind, 'INVALID');
});
