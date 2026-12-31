# Neptlium documentation

This is the knowledge router. **Current authority is subject-based.** Files under `archive/**` are historical evidence and compatibility paths at the docs root are not independent authorities.

## Start here

- Company strategy and product naming live in the [product constitution](product/PRODUCT.md) and [product hierarchy](product/HIERARCHY.md). The [Web contract](../apps/web/AGENTS.md) governs the executive-directed public experience.
- Find each application's working entry point in the [workspace guides](engineering/DEVELOPMENT.md#applications). Read the [engineering constitution](../AGENTS.md) before editing.
- For brand assets and visual work, start with [asset authority](experience/ASSETS.md) and the [design system](experience/DESIGN_SYSTEM.md).

## Current authority

- **Product:** [Surface inventory](product/SURFACES.md), [Product constitution](product/PRODUCT.md), [Hierarchy](product/HIERARCHY.md), [Capital](product/CAPITAL.md), [Treasury](product/TREASURY.md), [Pay](product/PAY.md), [Capital/Treasury account boundaries](product/ACCOUNT_BOUNDARIES.md)
- **Architecture:** [Platform architecture](architecture/ARCHITECTURE.md), [API](architecture/API.md), [ADRs](architecture/ADR/README.md)
- **Financial:** [Capital Account](financial/CAPITAL_ACCOUNT.md), [Funding](financial/FUNDING.md), [Transfers](financial/TRANSFERS.md), [Ledger and reconciliation](financial/LEDGER_AND_RECONCILIATION.md), [Canonical balances](financial/CANONICAL_BALANCES.md), [Allocation](financial/ALLOCATION.md), [Execution](financial/EXECUTION.md), [Payments](financial/PAYMENTS.md), [Investment Order Enrollment](financial/INVESTMENT_ORDER_ENROLLMENT.md)
- **Platform:** [Capability registry](platform/CAPABILITIES.md), [Identity](platform/IDENTITY.md), [Providers](platform/PROVIDERS.md), [Security](platform/SECURITY.md), [Security findings](platform/SECURITY_FINDINGS.md), [Authentication emails](platform/AUTH_EMAILS.md)
- **Experience:** [Design system](experience/DESIGN_SYSTEM.md), [Asset authority](experience/ASSETS.md), [Product experience](experience/PRODUCT_EXPERIENCE.md)
- **Engineering:** [Development](engineering/DEVELOPMENT.md), [CI](engineering/CI.md), [Environment](engineering/ENVIRONMENT.md), [GitHub governance](engineering/GITHUB_GOVERNANCE.md), [Branch hygiene](engineering/BRANCH_HYGIENE.md), [Platform integration and executive mission registry](engineering/PLATFORM_INTEGRATION.md)
- **Operations:** [Incident and recovery](operations/OPERATIONS.md), [Database](../supabase/README.md), [Deployment](operations/DEPLOYMENT.md), [Deployment architecture](operations/DEPLOYMENT_ARCHITECTURE.md), [Vercel](operations/VERCEL.md), [Admin operations](operations/ADMIN.md)
- **Verification:** [Gate 00 coverage](engineering/GATE-00.md), [Artemy automatic PR evidence and human sign-off](engineering/ARTEMY_PR_ACCEPTANCE.md)
- **Classification evidence:** [Documentation classification](DOCUMENT_CLASSIFICATION.md)

## Independent assurance

- **Artemis assurance plane:** [Foundation architecture, separation of duties, certification policy and rollout](engineering/ARTEMIS_ASSURANCE.md); [source coverage inventory](engineering/artemis/coverage.json). This source inventory is not itself a certification of financial, security or runtime behavior.

## Historical / archived

`archive/**` preserves historical prompts, audits, phase records, remediation evidence, and superseded material. Archived documents must not be used to infer current product availability, financial authority, provider activation, production configuration, or repository policy.

## Authority rule

Chronology does not establish authority. When documentation conflicts with current source, tests, configuration, migrations, or verified runtime state, investigate the conflict rather than creating another authority. Correct the current authoritative document in the same change when practical.
