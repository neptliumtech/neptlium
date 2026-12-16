import {
  summarizeCapitalEvidence,
  type CapitalAssetClass,
  type CapitalEvidenceInput,
} from './capital-evidence.js';
import type { PlatformContext } from './platform-context.js';

const classes: readonly CapitalAssetClass[] = [
  'CASH',
  'EQUITY',
  'FIXED_INCOME',
  'FUND',
  'DIGITAL_ASSET',
  'OTHER',
];
const bpsScale = 10_000n;
const weight = (value: bigint, total: bigint): number | null =>
  total === 0n ? null : Number((value * bpsScale) / total);

/**
 * Deterministic analytical extension of the evidence engine. The trusted caller
 * must establish inventory and ownership. Incomplete totals are never promoted.
 * Basis-point weights are truncated (sum may be below 10,000); never use them as
 * order sizes, spendable balances, or investment advice.
 */
export function summarizeCapitalIntelligence(
  context: PlatformContext,
  input: CapitalEvidenceInput,
) {
  const summary = summarizeCapitalEvidence(context, input);
  const excludedIds = new Set(summary.excluded.map((position) => position.positionId));
  const total =
    summary.verifiedSubtotalMinor === null ? null : BigInt(summary.verifiedSubtotalMinor);
  const included = input.positions.filter((position) => !excludedIds.has(position.positionId));
  const scope =
    summary.state === 'COMPLETE'
      ? 'COMPLETE_PORTFOLIO'
      : summary.state === 'PARTIAL'
        ? 'VERIFIED_SUBTOTAL'
        : 'UNAVAILABLE';
  const rows =
    total === null
      ? []
      : summary.includedExposure.map((row) => ({
          ...row,
          weightBasisPoints: weight(BigInt(row.valueMinor), total),
        }));
  const positionWeights =
    total === null
      ? []
      : included
          .map((position) => ({
            positionId: position.positionId,
            assetClass: position.assetClass,
            valueMinor: position.valuation!.valueMinor,
            weightBasisPoints: weight(BigInt(position.valuation!.valueMinor), total),
          }))
          .sort((a, b) => {
            const av = BigInt(a.valueMinor),
              bv = BigInt(b.valueMinor);
            return av > bv
              ? -1
              : av < bv
                ? 1
                : a.positionId < b.positionId
                  ? -1
                  : a.positionId > b.positionId
                    ? 1
                    : 0;
          });
  const exclusionCounts = {
    UNVERIFIED: 0,
    STALE: 0,
    MISSING_VALUATION: 0,
    REPORTING_UNIT_MISMATCH: 0,
  };
  for (const row of summary.excluded) exclusionCounts[row.reason]++;
  return {
    ...summary,
    concentration: {
      scope,
      denominatorMinor: summary.verifiedSubtotalMinor,
      rounding: 'TRUNCATED_BASIS_POINTS' as const,
      assetClasses: rows,
      // no holding concentration when the qualifying denominator is zero
      largestPosition: total !== null && total > 0n ? (positionWeights[0] ?? null) : null,
      positions: positionWeights,
    },
    evidenceQuality: {
      inventoryCoverage: summary.inventoryCoverage,
      inventoryFresh: summary.inventoryFresh,
      includedCount: summary.includedCount,
      excludedCount: summary.excluded.length,
      exclusions: exclusionCounts,
    },
  };
}

export type AssetClassShock = Readonly<Partial<Record<CapitalAssetClass, number>>>;

/**
 * Hypothetical static exposure shock, not a forecast or recommendation.
 * Each class's signed delta is truncated toward zero at reporting precision.
 * Missing shock values explicitly mean unchanged; no FX, fees, tax, distributions,
 * or new trades are inferred. Only a complete, fresh evidence baseline qualifies.
 */
export function modelCapitalScenario(
  context: PlatformContext,
  input: CapitalEvidenceInput,
  shocks: AssetClassShock,
) {
  const summary = summarizeCapitalIntelligence(context, input);
  if (
    typeof shocks !== 'object' ||
    shocks === null ||
    Array.isArray(shocks) ||
    (Object.getPrototypeOf(shocks) !== Object.prototype && Object.getPrototypeOf(shocks) !== null)
  ) {
    throw new Error('Invalid scenario shock map');
  }
  const shockByClass = new Map<CapitalAssetClass, number>();
  for (const [name, value] of Object.entries(shocks)) {
    if (
      !classes.includes(name as CapitalAssetClass) ||
      !Number.isSafeInteger(value) ||
      value < -10_000 ||
      value > 10_000
    )
      throw new Error('Invalid asset-class shock');
    shockByClass.set(name as CapitalAssetClass, value);
  }
  const common = {
    mode: 'HYPOTHETICAL_SCENARIO' as const,
    canonical: false as const,
    executionAuthorized: false as const,
    reporting: summary.reporting,
    asOf: summary.asOf,
    rounding: 'CLASS_DELTA_TOWARD_ZERO' as const,
    unspecifiedClassShockBasisPoints: 0,
    shocks: classes.map((assetClass) => ({
      assetClass,
      shockBasisPoints: shockByClass.get(assetClass) ?? 0,
    })),
  };
  if (summary.completePortfolioValueMinor === null) {
    return {
      ...common,
      state: 'UNAVAILABLE' as const,
      reason: 'INCOMPLETE_EVIDENCE' as const,
      baselineMinor: null,
      deltaMinor: null,
      modeledValueMinor: null,
      classes: [],
    };
  }
  const baseline = BigInt(summary.completePortfolioValueMinor);
  let delta = 0n;
  const modeled = classes.map((assetClass) => {
    const value = BigInt(
      summary.includedExposure.find((row) => row.assetClass === assetClass)?.valueMinor ?? '0',
    );
    const shock = shockByClass.get(assetClass) ?? 0;
    const change = (value * BigInt(shock)) / bpsScale;
    delta += change;
    return {
      assetClass,
      baseMinor: value.toString(),
      shockBasisPoints: shock,
      deltaMinor: change.toString(),
      modeledValueMinor: (value + change).toString(),
    };
  });
  return {
    ...common,
    state: 'MODELED' as const,
    reason: null,
    baselineMinor: baseline.toString(),
    deltaMinor: delta.toString(),
    modeledValueMinor: (baseline + delta).toString(),
    classes: modeled,
  };
}
