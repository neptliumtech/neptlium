# Customer account boundaries

## Current application topology

`apps/app` serves the current Personal account experience at `app.neptlium.com`. `apps/treasury` serves existing organization-facing routes at `treasury.neptlium.com`. Both use Supabase Auth. The [surface inventory](SURFACES.md) records implemented entry points. The [identity contract](../platform/IDENTITY.md) and [financial authority](../financial/LEDGER_AND_RECONCILIATION.md) govern runtime behavior.

## Target server-owned context

`apps/app` hosts Personal and Business. Supabase Auth establishes the human identity. The API resolves the stable Neptlium principal and returns only the contexts it can verify. Personal resolves to a stable individual owner. Business resolves to a stable organization owner with active membership, a role, the required permissions and the applicable verification and policy state. Business onboarding creates or joins an organization and preserves the individual's existing account and history.

At context selection, authorize the requested context for the authenticated principal on the server. Recheck identity, active membership, permission, ownership and applicable state on every scoped request and consequential action. Treat route parameters, form fields, browser preferences and request headers as input. Missing, expired or revoked authority fails closed. Scope drafts, cache keys, queries, exports and event feeds to the resolved owner. Switching must discard previously scoped UI state. An in-flight command remains bound to its originally authorized owner and must satisfy applicable final checks before execution.

Keep accounts, addresses, recipients, activities, documents, positions, balances, reservations, intents, approvals and ledger references isolated by owner. Eligibility and grants retain the owning context. Supabase policies and database constraints apply wherever those paths have database access. Use the [canonical balances](../financial/CANONICAL_BALANCES.md), [ledger and reconciliation](../financial/LEDGER_AND_RECONCILIATION.md) and [entitlement and identity boundaries](../platform/IDENTITY.md) when implementing or testing isolation.

## Business verification and customer controls

Organization verification has its own status and submission lifecycle. Store verification artifacts privately, validate uploads on the server, limit document access, and audit status decisions. Authenticated access, organization verification, delegated authority, membership tier and entitlement are separate checks. A paid membership cannot convey financial ownership or replace mandatory verification. Preserve security, support and lawful access to customer records and eligible customer funds.

## Treasury migration parity

Preserve existing sign-in, onboarding, role and policy checks, liquidity and balance views, counterparties, approvals, movement and payment workflows, settlements, reconciliation, audit and records until cutover. Record exact legacy and target routes, identities, commands, projections, failure states, tests and known unavailable capabilities in the [programme register](../engineering/NPT_BUILD_001.md).

For independent parity, compare equivalent Dev fixtures using at least two organizations and a Personal owner. Verify role changes and revocation, context switching, direct URL and API access, transaction details, asynchronous outcomes, duplicate and resumed operations, stale or missing evidence, reporting, documents and audit attribution. Include responsive and keyboard evidence for applicable flows. Demonstrate that sessions and financial references survive rollback without rewriting ledger history.

Retain the current Treasury deployment, links and routes while any mandatory comparison is outstanding. Redirects, deployment changes and retirement require reviewed parity evidence and separate cutover approval.
