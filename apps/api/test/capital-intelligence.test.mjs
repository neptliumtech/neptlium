import test from 'node:test';
import assert from 'node:assert/strict';
import {
  modelCapitalScenario,
  summarizeCapitalIntelligence,
} from '../dist/capital-intelligence.js';

const owner = { type: 'individual', id: '00000000-0000-4000-8000-000000000001' };
const platformOwnerId = '00000000-0000-4000-8000-000000000002';
const context = {
  ownerType: owner.type,
  ownerId: owner.id,
  platformOwnerId,
  actorPrincipalId: '00000000-0000-4000-8000-000000000003',
  permissions: { read: true, operate: true, approve: true, administer: true },
};
const asOf = '2026-12-16T12:00:00Z';
const position = (id, value, assetClass = 'EQUITY', overrides = {}) => ({
  owner,
  platformOwnerId,
  positionId: id,
  assetClass,
  evidenceState: 'VERIFIED',
  evidenceRef: 'evidence-' + id,
  observedAt: asOf,
  valuation: { currency: 'USD', decimals: 2, valueMinor: value, asOf },
  ...overrides,
});
const input = (positions, coverage = 'COMPLETE') => ({
  reporting: { currency: 'USD', decimals: 2 },
  inventory: { coverage, evidenceRef: 'inventory', observedAt: asOf },
  positions,
  asOf,
  maxEvidenceAgeMs: 86_400_000,
});
test('exact concentration weights and stable top position; no floating-point aggregation', () => {
  const result = summarizeCapitalIntelligence(
    context,
    input([
      position('b', '100000000000000000000001'),
      position('a', '100000000000000000000001'),
      position('c', '100000000000000000000001', 'CASH'),
    ]),
  );
  assert.equal(result.concentration.scope, 'COMPLETE_PORTFOLIO');
  assert.equal(result.concentration.denominatorMinor, '300000000000000000000003');
  assert.equal(result.concentration.largestPosition.positionId, 'a');
  assert.deepEqual(
    result.concentration.assetClasses.map((row) => row.weightBasisPoints),
    [3333, 6666],
  );
  assert.ok(result.concentration.positions.every((row) => row.weightBasisPoints === 3333));
  assert.equal(result.canonical, false);
});
test('partial exposure explicitly references its subtotal, never total or scenario', () => {
  const data = input([
    position('a', '100'),
    position('b', '200', 'CASH', { evidenceState: 'OBSERVED' }),
  ]);
  const result = summarizeCapitalIntelligence(context, data);
  assert.equal(result.concentration.scope, 'VERIFIED_SUBTOTAL');
  assert.equal(result.completePortfolioValueMinor, null);
  assert.equal(result.concentration.denominatorMinor, '100');
  assert.equal(result.evidenceQuality.exclusions.UNVERIFIED, 1);
  assert.equal(modelCapitalScenario(context, data, { EQUITY: -1000 }).state, 'UNAVAILABLE');
  assert.equal(modelCapitalScenario(context, data, { EQUITY: -1000 }).modeledValueMinor, null);
});
test('zero complete inventory is distinct from unknown empty and has no concentration', () => {
  const complete = summarizeCapitalIntelligence(context, input([]));
  assert.equal(complete.concentration.denominatorMinor, '0');
  assert.equal(complete.concentration.largestPosition, null);
  const unknown = summarizeCapitalIntelligence(context, input([], 'UNKNOWN'));
  assert.equal(unknown.concentration.denominatorMinor, null);
  assert.equal(unknown.concentration.scope, 'UNAVAILABLE');
  assert.equal(modelCapitalScenario(context, input([]), {}).modeledValueMinor, '0');
  assert.equal(modelCapitalScenario(context, input([], 'UNKNOWN'), {}).modeledValueMinor, null);
});
test('scenario shock uses signed exact class deltas, unchanged classes and no execution', () => {
  const data = input([
    position('a', '12345'),
    position('b', '9999', 'CASH'),
    position('c', '7', 'DIGITAL_ASSET'),
  ]);
  const result = modelCapitalScenario(context, data, { EQUITY: -1234, DIGITAL_ASSET: 10000 });
  assert.equal(result.state, 'MODELED');
  assert.equal(result.baselineMinor, '22351');
  assert.equal(result.deltaMinor, '-1516'); // 12345 * -1234 / 10000 truncates to -1523; +7
  assert.equal(result.modeledValueMinor, '20835');
  assert.equal(result.classes.find((row) => row.assetClass === 'CASH').deltaMinor, '0');
  assert.equal(result.canonical, false);
  assert.equal(result.executionAuthorized, false);
});
test('total loss is modeled as exactly zero, positive shock preserves exact huge values', () => {
  const data = input([position('a', '999999999999999999999999999999')]);
  assert.equal(modelCapitalScenario(context, data, { EQUITY: -10000 }).modeledValueMinor, '0');
  assert.equal(
    modelCapitalScenario(context, data, { EQUITY: 10000 }).modeledValueMinor,
    '1999999999999999999999999999998',
  );
});
test('invalid or non-integer shocks are rejected', () => {
  for (const shocks of [
    { FX: 1 },
    { EQUITY: 0.1 },
    { EQUITY: 10001 },
    { EQUITY: -10001 },
    { EQUITY: Infinity },
    { EQUITY: '100' },
    null,
    [],
    new Date(),
  ]) {
    assert.throws(
      () => modelCapitalScenario(context, input([position('a', '100')]), shocks),
      /scenario|shock/i,
    );
  }
});
test('both functions use evidence authorization; cross-owner and duplicate inputs fail closed', () => {
  const foreign = position('a', '100', 'EQUITY', {
    owner: { type: 'individual', id: '00000000-0000-4000-8000-000000000009' },
  });
  const denied = { ...context, permissions: { ...context.permissions, read: false } };
  assert.throws(() => summarizeCapitalIntelligence(context, input([foreign])), /cross-owner/i);
  assert.throws(() => modelCapitalScenario(denied, input([position('a', '100')]), {}), /denied/i);
  assert.throws(
    () => modelCapitalScenario(context, input([position('a', '100'), position('a', '100')]), {}),
    /duplicate/i,
  );
});
