# Neptlium Product Hierarchy

This document is the canonical naming and product-family contract for Neptlium.

## Master brand

**Neptlium** is the company and platform brand. Product names extend the master brand; they do not create disconnected sub-brands.

The capital operating platform serves individuals and institutions within Neptlium’s [solutions-led company strategy](PRODUCT.md).

The [Public Web contract](../../apps/web/AGENTS.md) governs audience language and navigation. The durable Wealth, Treasury, Institutional and Infrastructure boundaries below govern product naming and ownership.

Public discovery is solutions-led, presenting Wealth and Treasury as the two customer-facing product journeys and Institutional as a separately qualified planned direction. Institutional is a planned solution area; Infrastructure remains a developer and service layer. Portfolio, investments, allocation and intelligence are capabilities rather than standalone products. This presentation does not change the long-term product-family boundaries.

## Long-term hierarchy

### Neptlium Wealth

Audience: individuals and personal investors, including people starting with modest capital.

Primary responsibilities:

- investing;
- personal portfolio visibility;
- wealth, planning and allocation context;
- personal activity and records.

Canonical authenticated application: `apps/app` at `https://app.neptlium.com`.

**Name and domain.** Neptlium Wealth is the customer-facing name of the individual product (executive decision, Unified Product Authority Addendum, 2026-12). Capital remains the financial domain beneath it. The rename is user-facing only:

- **CURRENT:** the `apps/app` product name, navigation group and account-context copy read Neptlium Wealth. `packages/types` carries the name under the stable `capital` key.
- **Unchanged:** Capital Account (the funding and capital-movement workspace inside Wealth), `/dashboard/capital*` routes, `/v1/capital-account/*` and other API contracts, `capital_*` and `canonical_capital_*` database identifiers, ledger identifiers and [Capital](CAPITAL.md) financial documentation. Changing any of them requires a separately reviewed migration.
- **TRANSITION:** Public Web copy that still says Neptlium Capital changes only through the [Public Web contract](../../apps/web/AGENTS.md).

### Neptlium Treasury

Audience: businesses, finance teams and treasury operators.

Primary responsibilities:

- business treasury;
- payments and receivables;
- stablecoin operations;
- counterparties;
- approvals and policy;
- risk and controls;
- organization reporting and auditability.

Canonical authenticated application: `apps/treasury` at `https://treasury.neptlium.com`.

The root owner is an organization. Human authentication does not itself grant treasury authority. Membership, role, permissions, policy and approval state remain server-owned authorization concerns.

### Neptlium Institutional

Audience: funds, family offices, asset managers and other institutional operators.

This is a long-term product pillar, not a claim of currently deployed capability. It may share infrastructure with Neptlium Treasury while maintaining explicit institutional account, control, reporting and API contracts.

Primary responsibilities:

- institutional account structures;
- institutional controls and approvals;
- advanced reporting;
- programmatic APIs and operational integrations.

No standalone production domain is canonical until a corresponding application is implemented and deployed.

### Neptlium Infrastructure

Audience: developers, integrators and platform operators.

Primary surfaces:

- **Neptlium Pay** — `apps/pay`, `https://pay.neptlium.com`;
- **Neptlium API** — `apps/api`, `https://api.neptlium.com`;
- **Neptlium Docs** — `apps/docs`, `https://docs.neptlium.com`;
- **Neptlium Status** — `apps/status`, `https://status.neptlium.com`.

Infrastructure surfaces expose product capabilities without collapsing authentication, authorization, custody, execution, settlement, ledger and reconciliation boundaries.

### Shared capabilities and internal operations

- **Wallet** is a shared capability inside Wealth, Treasury and Pay, not a product or application. Observation, connectivity, custody, signing, transfer authorization and settlement remain distinct states.
- **Neptlium One** is the internal operations experience in `apps/admin`. It is operator tooling, not a customer product.
- No product requires a new application, database, ledger, authentication system or intelligence engine. Supabase Auth remains the sole authentication authority.

## Platform topology

```text
NEPTLIUM
│
├── Wealth (Capital domain)
│   ├── Individuals
│   ├── Investing
│   ├── Portfolio
│   └── Planning
│
├── Treasury
│   ├── Businesses
│   ├── Payments
│   ├── Stablecoins
│   ├── Approvals
│   └── Policies
│
├── Institutional
│   ├── Funds
│   ├── Family offices
│   ├── Asset managers
│   └── APIs
│
└── Infrastructure
    ├── Pay
    ├── API
    ├── Docs
    └── Status
```

## Naming rules

1. Customer-facing product names use the `Neptlium <Product>` pattern.
2. The business treasury product is named **Neptlium Treasury** everywhere: source, UI, docs, tests, package identity and deployment topology.
3. New product names require an update to this document and `packages/types/src/product-family.ts` in the same reviewed change.
4. Marketing category labels such as “Business” or “Individuals” describe audiences; they are not product names.
5. Product names must not imply unsupported custody, banking, yield, settlement, regulatory or execution capability.

## Ownership boundary

Financial objects retain explicit owner semantics:

```text
owner_type = INDIVIDUAL | ORGANIZATION
owner_id   = stable owner identifier
```

Neptlium Wealth is personal capital. Neptlium Treasury is organizational capital. The same authenticated human may eventually access both, but the financial contexts remain isolated.
