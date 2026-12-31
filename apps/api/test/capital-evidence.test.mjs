import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeCapitalEvidence } from '../dist/capital-evidence.js';

const owner = { type: 'individual', id: '00000000-0000-4000-8000-000000000001' };
const platformOwnerId = '00000000-0000-4000-8000-000000000002';
const actorPrincipalId = '00000000-0000-4000-8000-000000000003';
const context = {
  ownerType: owner.type,
  ownerId: owner.id,
  platformOwnerId,
  actorPrincipalId,
  permissions: { read: true, operate: true, approve: true, administer: true },
};
const asOf = '2026-12-16T12:00:00Z';
const position = (overrides = {}) => ({
  owner,
  platformOwnerId,
  positionId: 'position-1',
  assetClass: 'CASH',
  evidenceState: 'VERIFIED',
  evidenceRef: 'evidence-1',
  observedAt: asOf,
  valuation: { currency: 'USD', decimals: 2, valueMinor: '8200000', asOf },
  ...overrides,
});
const input = (positions = [position()], overrides = {}) => ({
  reporting: { currency: 'USD', decimals: 2 },
  inventory: { coverage: 'COMPLETE', evidenceRef: 'inventory-1', observedAt: asOf },
  positions,
  asOf,
  maxEvidenceAgeMs: 86_400_000,
  ...overrides,
});
const evaluate = (positions, overrides) =>
  summarizeCapitalEvidence(context, input(positions, overrides));

test('whole-portfolio analytical value and exposure use exact minor-unit strings', () => {
  const result = evaluate([
    position(),
    position({
      positionId: 'position-2',
      assetClass: 'DIGITAL_ASSET',
      valuation: { currency: 'USD', decimals: 2, valueMinor: '2400000', asOf },
    }),
  ]);
  assert.equal(result.state, 'COMPLETE');
  assert.equal(result.canonical, false);
  assert.equal(result.mode, 'READ_ONLY_ANALYTICS');
  assert.equal(result.completePortfolioValueMinor, '10600000');
  assert.deepEqual(result.includedExposure, [
    { assetClass: 'CASH', valueMinor: '8200000' },
    { assetClass: 'DIGITAL_ASSET', valueMinor: '2400000' },
  ]);
});

test('large integer amounts are added without floating-point loss', () => {
  const value = '999999999999999999999999999999';
  const result = evaluate([
    position({ valuation: { currency: 'USD', decimals: 2, valueMinor: value, asOf } }),
    position({
      positionId: 'position-2',
      valuation: { currency: 'USD', decimals: 2, valueMinor: '1', asOf },
    }),
  ]);
  assert.equal(result.completePortfolioValueMinor, '1000000000000000000000000000000');
});

test('unverified positions are excluded and prevent a complete total', () => {
  const result = evaluate([
    position(),
    position({ positionId: 'position-2', evidenceState: 'OBSERVED' }),
    position({ positionId: 'position-3', evidenceState: 'REPORTED' }),
  ]);
  assert.equal(result.state, 'PARTIAL');
  assert.equal(result.verifiedSubtotalMinor, '8200000');
  assert.equal(result.completePortfolioValueMinor, null);
  assert.deepEqual(
    result.excluded.map((p) => p.reason),
    ['UNVERIFIED', 'UNVERIFIED'],
  );
});

test('missing price, stale evidence, stale valuation and mismatched units remain explicit', () => {
  const result = evaluate([
    position({ valuation: null }),
    position({ positionId: 'p2', observedAt: '2026-12-14T12:00:00Z' }),
    position({
      positionId: 'p3',
      valuation: { currency: 'USD', decimals: 2, valueMinor: '1', asOf: '2026-12-14T12:00:00Z' },
    }),
    position({
      positionId: 'p4',
      valuation: { currency: 'EUR', decimals: 2, valueMinor: '1', asOf },
    }),
    position({
      positionId: 'p5',
      valuation: { currency: 'USD', decimals: 3, valueMinor: '1', asOf },
    }),
  ]);
  assert.equal(result.state, 'UNAVAILABLE');
  assert.equal(result.completePortfolioValueMinor, null);
  assert.equal(result.verifiedSubtotalMinor, null);
  assert.deepEqual(
    result.excluded.map((p) => p.reason),
    ['MISSING_VALUATION', 'STALE', 'STALE', 'REPORTING_UNIT_MISMATCH', 'REPORTING_UNIT_MISMATCH'],
  );
});

test('partial or stale inventory cannot produce a complete portfolio value', () => {
  for (const inventory of [
    { coverage: 'PARTIAL', evidenceRef: 'inv', observedAt: asOf },
    { coverage: 'UNKNOWN', evidenceRef: 'inv', observedAt: asOf },
    { coverage: 'COMPLETE', evidenceRef: 'inv', observedAt: '2026-12-14T12:00:00Z' },
  ]) {
    const result = evaluate([position()], { inventory });
    assert.equal(result.state, 'PARTIAL');
    assert.equal(result.completePortfolioValueMinor, null);
    assert.equal(result.verifiedSubtotalMinor, '8200000');
  }
});

test('explicit fresh complete empty inventory is zero; unknown empty inventory is not', () => {
  assert.equal(evaluate([]).completePortfolioValueMinor, '0');
  const unknown = evaluate([], {
    inventory: { coverage: 'UNKNOWN', evidenceRef: 'inv', observedAt: asOf },
  });
  assert.equal(unknown.state, 'UNAVAILABLE');
  assert.equal(unknown.completePortfolioValueMinor, null);
  assert.equal(unknown.verifiedSubtotalMinor, null);
});

test('denies reads and rejects cross-owner positions even if evidence is unverified', () => {
  assert.throws(
    () => summarizeCapitalEvidence({ ...context, permissions: { read: false } }, input()),
    /read denied/,
  );
  assert.throws(
    () =>
      evaluate([
        position({ owner: { ...owner, type: 'organization' }, evidenceState: 'OBSERVED' }),
      ]),
    /Cross-owner/,
  );
  assert.throws(() => evaluate([position({ platformOwnerId: actorPrincipalId })]), /Cross-owner/);
  assert.throws(
    () => evaluate([position({ owner: { ...owner, id: actorPrincipalId } })]),
    /Cross-owner/,
  );
});

test('organization viewer context can read only its own logical positions', () => {
  const organization = { type: 'organization', id: actorPrincipalId };
  const organizationContext = {
    ...context,
    ownerType: organization.type,
    ownerId: organization.id,
    role: 'viewer',
    permissions: { read: true, operate: false, approve: false, administer: false },
  };
  assert.equal(
    summarizeCapitalEvidence(organizationContext, input([position({ owner: organization })]))
      .completePortfolioValueMinor,
    '8200000',
  );
  assert.throws(() => summarizeCapitalEvidence(organizationContext, input()), /Cross-owner/);
});

test('duplicate logical positions are rejected rather than double counted', () => {
  assert.throws(
    () => evaluate([position(), position({ evidenceRef: 'other-evidence' })]),
    /Duplicate logical position/,
  );
});

test('malformed or future evidence fails closed', () => {
  for (const invalid of [
    position({ evidenceRef: '' }),
    position({ observedAt: '2026-02-30T12:00:00Z' }),
    position({ observedAt: '2026-12-16T12:00:01Z' }),
    position({
      valuation: { currency: 'USD', decimals: 2, valueMinor: '1', asOf: '2026-12-16T12:00:01Z' },
    }),
    position({ evidenceState: 'OTHER' }),
    position({ assetClass: 'UNKNOWN' }),
    position({ valuation: { currency: 'USD', decimals: 7, valueMinor: '1', asOf } }),
    ...['-1', '03', '1.2', '1e5', 10, '9'.repeat(79)].map((valueMinor) =>
      position({
        valuation: { currency: 'USD', decimals: 2, valueMinor, asOf },
      }),
    ),
  ])
    assert.throws(() => evaluate([invalid]));
  assert.throws(() => evaluate([position()], { maxEvidenceAgeMs: 0 }), /freshness policy/);
});
