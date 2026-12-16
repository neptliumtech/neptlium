import { normalizeOwner, normalizeUuid, type PlatformOwnerRef } from './platform-core-domain.js';
import type { PlatformContext } from './platform-context.js';

export type CapitalAssetClass =
  'CASH' | 'EQUITY' | 'FIXED_INCOME' | 'FUND' | 'DIGITAL_ASSET' | 'OTHER';
export type EvidenceState = 'VERIFIED' | 'OBSERVED' | 'REPORTED' | 'UNAVAILABLE';
export type InventoryCoverage = 'COMPLETE' | 'PARTIAL' | 'UNKNOWN';

export interface PositionEvidence {
  readonly owner: PlatformOwnerRef;
  readonly platformOwnerId: string;
  // Stable logical position identity, not a provider event or transaction ID.
  readonly positionId: string;
  readonly assetClass: CapitalAssetClass;
  readonly evidenceState: EvidenceState;
  readonly evidenceRef: string;
  readonly observedAt: string;
  readonly valuation: {
    readonly currency: string;
    readonly decimals: number;
    readonly valueMinor: string;
    readonly asOf: string;
  } | null;
}

export interface CapitalEvidenceInput {
  readonly reporting: { readonly currency: string; readonly decimals: number };
  // Inventory completeness is separately evidenced by the trusted upstream read.
  readonly inventory: {
    readonly coverage: InventoryCoverage;
    readonly evidenceRef: string;
    readonly observedAt: string;
  };
  readonly positions: readonly PositionEvidence[];
  readonly asOf: string;
  readonly maxEvidenceAgeMs: number;
}

type ExclusionReason = 'UNVERIFIED' | 'STALE' | 'MISSING_VALUATION' | 'REPORTING_UNIT_MISMATCH';

const assetClasses: readonly CapitalAssetClass[] = [
  'CASH',
  'EQUITY',
  'FIXED_INCOME',
  'FUND',
  'DIGITAL_ASSET',
  'OTHER',
];
const evidenceStates: readonly EvidenceState[] = [
  'VERIFIED',
  'OBSERVED',
  'REPORTED',
  'UNAVAILABLE',
];
const inventoryCoverages: readonly InventoryCoverage[] = ['COMPLETE', 'PARTIAL', 'UNKNOWN'];
const opaqueRef = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

function assertRef(value: string): void {
  if (typeof value !== 'string' || !opaqueRef.test(value)) {
    throw new Error('An opaque position/evidence reference is required');
  }
}

function timestamp(value: string): number {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
  ) {
    throw new Error('Evidence timestamp must be UTC ISO 8601');
  }
  const parsed = Date.parse(value);
  const normalized = value.includes('.') ? value : value.replace('Z', '.000Z');
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== normalized) {
    throw new Error('Invalid evidence timestamp');
  }
  return parsed;
}

function reportingUnit(unit: { readonly currency: string; readonly decimals: number }): void {
  if (
    typeof unit.currency !== 'string' ||
    !/^[A-Z]{3}$/.test(unit.currency) ||
    !Number.isInteger(unit.decimals) ||
    unit.decimals < 0 ||
    unit.decimals > 6
  ) {
    throw new Error('Invalid reporting currency or minor-unit precision');
  }
}

function exactValue(value: string): bigint {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(value)) {
    throw new Error('Position valuation must be an exact non-negative minor-unit string');
  }
  return BigInt(value);
}

/**
 * Read-only analytical projection over one server-resolved ownership context.
 *
 * The caller must resolve PlatformContext through the API authority boundary,
 * attest inventory coverage, deduplicate logical positions across sources, and
 * supply validated valuation/evidence records. Neither browser declarations nor
 * provider observations alone may establish VERIFIED or COMPLETE. This engine
 * does not obtain evidence, establish ownership, authorize any financial action,
 * value unpriced assets, or derive spendable/canonical ledger balances.
 */
export function summarizeCapitalEvidence(context: PlatformContext, input: CapitalEvidenceInput) {
  if (context.permissions.read !== true) throw new Error('Capital evidence read denied');
  const owner = normalizeOwner({ type: context.ownerType, id: context.ownerId });
  const platformOwnerId = normalizeUuid(context.platformOwnerId, 'platform owner id');
  const asOf = timestamp(input.asOf);
  if (
    !Number.isSafeInteger(input.maxEvidenceAgeMs) ||
    input.maxEvidenceAgeMs <= 0 ||
    input.maxEvidenceAgeMs > 365 * 24 * 60 * 60 * 1000
  ) {
    throw new Error('Invalid evidence freshness policy');
  }
  const isFresh = (time: number) => asOf - time <= input.maxEvidenceAgeMs;
  const notFuture = (value: string) => {
    const time = timestamp(value);
    if (time > asOf) throw new Error('Future-dated evidence is not admissible');
    return time;
  };
  reportingUnit(input.reporting);
  assertRef(input.inventory.evidenceRef);
  if (!inventoryCoverages.includes(input.inventory.coverage))
    throw new Error('Invalid coverage state');
  const inventoryFresh = isFresh(notFuture(input.inventory.observedAt));
  if (input.positions.length > 10_000)
    throw new Error('Position inventory exceeds projection limit');

  const seen = new Set<string>();
  const exposure = new Map<CapitalAssetClass, bigint>();
  const excluded: { positionId: string; reason: ExclusionReason }[] = [];
  let verifiedSubtotal = 0n;
  let includedCount = 0;

  for (const position of input.positions) {
    const positionOwner = normalizeOwner(position.owner);
    if (
      positionOwner.type !== owner.type ||
      positionOwner.id !== owner.id ||
      normalizeUuid(position.platformOwnerId, 'position platform owner id') !== platformOwnerId
    ) {
      throw new Error('Cross-owner capital evidence is forbidden');
    }
    assertRef(position.positionId);
    if (seen.has(position.positionId)) throw new Error('Duplicate logical position');
    seen.add(position.positionId);
    assertRef(position.evidenceRef);
    if (!assetClasses.includes(position.assetClass)) throw new Error('Invalid asset class');
    if (!evidenceStates.includes(position.evidenceState)) throw new Error('Invalid evidence state');
    const observedAt = notFuture(position.observedAt);
    let value: bigint | null = null;
    let valuationFresh = false;
    if (position.valuation !== null) {
      reportingUnit(position.valuation);
      value = exactValue(position.valuation.valueMinor);
      valuationFresh = isFresh(notFuture(position.valuation.asOf));
    }

    let reason: ExclusionReason | null = null;
    if (position.evidenceState !== 'VERIFIED') reason = 'UNVERIFIED';
    else if (!isFresh(observedAt)) reason = 'STALE';
    else if (position.valuation === null) reason = 'MISSING_VALUATION';
    else if (!valuationFresh) reason = 'STALE';
    else if (
      position.valuation.currency !== input.reporting.currency ||
      position.valuation.decimals !== input.reporting.decimals
    ) {
      reason = 'REPORTING_UNIT_MISMATCH';
    }
    if (reason !== null) {
      excluded.push({ positionId: position.positionId, reason });
      continue;
    }
    if (value === null) throw new Error('Missing included valuation');
    verifiedSubtotal += value;
    includedCount += 1;
    exposure.set(position.assetClass, (exposure.get(position.assetClass) ?? 0n) + value);
  }

  const complete =
    input.inventory.coverage === 'COMPLETE' && inventoryFresh && excluded.length === 0;
  const state = complete ? 'COMPLETE' : includedCount > 0 ? 'PARTIAL' : 'UNAVAILABLE';
  return {
    mode: 'READ_ONLY_ANALYTICS' as const,
    canonical: false as const,
    state,
    asOf: input.asOf,
    reporting: { ...input.reporting },
    inventoryCoverage: input.inventory.coverage,
    inventoryFresh,
    totalPositions: input.positions.length,
    includedCount,
    // Partial subtotal is never presented as a complete portfolio value.
    verifiedSubtotalMinor: complete || includedCount > 0 ? verifiedSubtotal.toString() : null,
    completePortfolioValueMinor: complete ? verifiedSubtotal.toString() : null,
    includedExposure: assetClasses.flatMap((assetClass) => {
      const value = exposure.get(assetClass);
      return value === undefined ? [] : [{ assetClass, valueMinor: value.toString() }];
    }),
    excluded,
  };
}
