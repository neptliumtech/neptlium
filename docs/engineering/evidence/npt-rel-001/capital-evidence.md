# NPT-REL-001 — Capital Evidence projection candidate

Baseline: `eec52a40d6918759ad269eb3d10593faab9eea37`. Work item: [#296](https://github.com/neptliumtech/neptlium/issues/296).

## Purpose and scope

The approved competitive direction studies Coinbase, Revolut, Phantom, Robinhood, SoFi, BlackRock Aladdin, Wealthfront, UBS and the existing whole-portfolio/advisor software market. This first bounded increment is a deterministic, read-only projection for one already authorized personal Capital or organization Treasury context. It provides a foundation for later customer-visible portfolio evidence and exposure analysis. It does not implement a connected portfolio product.

- [Owner/context authority](../../../../apps/api/src/platform-context.ts) resolves the trusted platform context; this module checks read permission and both ownership identities.
- [Projection](../../../../apps/api/src/capital-evidence.ts) requires explicit inventory coverage, validated evidence state, valuation, reporting units, timestamps and an externally governed freshness policy.
- Exact non-negative minor-unit strings are aggregated with BigInt, separately from canonical ledger balances. Currency conversion, securities pricing and stablecoin valuation are not inferred.
- Duplicate logical positions and cross-owner records fail closed. Observed, reported, stale, unvalued and reporting-unit-mismatched records do not contribute to the analytical amount; the projection records an exclusion reason.
- Complete portfolio value is present only when the supplied inventory is explicitly complete and fresh and no position was excluded. Partial verified subtotal is distinct from complete value; unknown empty inventory is not zero.
- The result is non-canonical, not spendable liquidity, net worth, an investment recommendation, or execution authority. Included exposure is by asset class among eligible valued asset positions, not a comprehensive risk model.

## Preconditions for integration

The module is not routed, persisted, enabled, or consumed by any customer surface. The existing [Capital account](../../../financial/CANONICAL_BALANCES.md) and [Treasury account boundary](../../../product/ACCOUNT_BOUNDARIES.md) remain authoritative.

Before integration, independently certify server-resolved identity and ownership, the durable consent/connection model, logical-position reconciliation across custodians, inventory completeness, provenance and market-data entitlement, pricing methodology and reporting unit registry. Build a versioned API read model, owner-isolation tests, rate limiting and truthful Web/App/Treasury projections. Never accept VERIFIED, COMPLETE, freshness limits, reporting precision or owner context from raw browser requests. Legal and provider reviews are separate prerequisites to any regulated advice, custody, funding or execution.

The [tests](../../../../apps/api/test/capital-evidence.test.mjs) cover exact amounts, missing and stale evidence, duplicate positions, currency and precision mismatches, empty/unknown state, invalid input, future dates, denied reads and personal/organization isolation at the pure-function boundary. This does not certify hosted authorization or a provider integration.

## Acceptance

Candidate only; independent review and exact-head CI pending. No database migrations, provider calls, account configuration, deployment, billing, ledger writes, or live financial operations are authorized. Revert/removal of these isolated files is the rollback for the unintegrated candidate. Preserve existing open work, including #225, #257, #282, #285 and #290–#295; no existing source file is modified.

## REL-01/02 baseline and REL-03 extension

The dated [competitive register](competitive-register.md) provides primary-source capability evidence and explicit discovery boundaries, not a conclusion that competitors lack the proposed capabilities. Preserve the existing commercial catalogue and ownership boundaries.

The [capital intelligence extension](../../../../apps/api/src/capital-intelligence.ts) reuses the evidence projection to produce exact basis-point concentration, scope-aware exposure and exclusion counts, and static class-shock scenarios. Weight ratios truncate; weights in a partial verified subtotal must not be displayed as whole-portfolio shares. Scenario deltas truncate toward zero at the reporting precision. No scenario is produced when inventory is partial, stale, or unknown. A known zero is treated differently from unknown, and modeling never grants execution.

Tests: [capital-intelligence.test.mjs](../../../../apps/api/test/capital-intelligence.test.mjs). Read-only deterministic code only. No endpoint, data connection, market-data source or persistent snapshot is enabled. REL-04 requires the independently accepted identity/context candidates and a verified consent/source/valuation contract. No hosted changes or live financial operations are part of this candidate.
