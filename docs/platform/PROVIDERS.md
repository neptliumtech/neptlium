# Provider Architecture

Providers are replaceable infrastructure/capability adapters. Neptlium owns stable principal identity, authorization, policy, intents, canonical ledger, reservations, lifecycle, audit, and reconciliation.

## Supabase Auth

Supabase Auth is the sole active authentication provider for customer and operator surfaces under the [repository constitution](../../AGENTS.md). The [identity contract](IDENTITY.md) owns principal resolution, tenant authorization and the status of historical identity experiments.

## Supabase — persistence provider

Supabase is server-side data infrastructure where configured: PostgreSQL persistence, migrations, repositories, constraints/RLS, rate limiting, provider inboxes, audit, identity mapping storage, financial state, and reconciliation.

Supabase service-role access is infrastructure authority only. It is never a customer/operator browser credential or financial authorization mechanism.

## Circle

**TRANSITION (local, unreleased):** Wallets v2 signature verification and evidence-only inbox ingress are implemented behind explicit subscription/environment/key bindings. No configuration is enabled. Fenced consumption depends on unapplied [Gate 01B proposals](../engineering/proposals/gate-01b/README.md); source does not establish deployed verification or provider capability.

Circle Developer-Controlled Wallets is a capital-provider adapter in the API architecture.

Implemented source may include wallet/address lookup and provider observations. Configuration or source support does not establish customer-facing production eligibility. Provider balance/transaction observations are evidence and remain non-canonical until governed posting/reconciliation.

Circle credentials and entity secrets are server-only.

## Privy — customer-controlled wallet infrastructure

Privy is the selected embedded-wallet provider. Supabase Auth remains the sole Neptlium login and session authority. A Privy wallet binding is not an alternate identity mapping, and wallet ownership does not confer Neptlium financial authorization.

The production convergence candidate #361 combines the ownership challenge, read-only wallet observation, customer-only quorum validator and Personal binding rehearsal. The existing evidence adapters retain their development-only scope; the SQL rehearsal is not an applied production binding. The provider-management connectivity probe on main is not evidence of customer ownership or signing authority.

Production activation is a delivery objective. Activate each independently ready capability after authenticated production app and policy verification, durable principal binding, server-owned authorization, exact-revision acceptance and deployed runtime verification. Do not infer readiness from a successful fixture, provider account login or chain RPC response. Preserve customer signing authority and canonical PostgreSQL reconciliation.

See [Privy production convergence](PRIVY.md) for the current integration sequence and evidence boundaries.

## Alchemy

The production Address Activity path verifies the exact request bytes before UTF-8 decoding and acknowledges only persisted events or digest-matched duplicates. Recovery selects only signed live Alchemy events through `due_scoped_provider_webhooks_v2`. A malformed or mixed batch blocks the entire scan before claiming. Event identity must match the acquired claim. See the [operator procedure](../operations/runbooks/provider-webhook-fencing.md) for recovery and governed address changes.

The Base USDC inbox consumer pins the database origin to the network environment. It verifies the returned route, rejects memo-dependent attribution and rereads each distinct block height under the claim lease after route lookup. A changed block invalidates the batch. This adds one RPC per distinct height and cannot establish finality or detect a later reorganization. Live worker scheduling and reconciliation require separate operational acceptance.

**TRANSITION (local, unreleased):** ingress binds webhook identity, event type and network. An unscheduled read-only Base USDC consumer validates receipt/log/block and route evidence before proposed durable observation storage. This does not establish settlement or available capital. See [Gate 01B dependencies](../engineering/proposals/gate-01b/README.md).

Alchemy is observation/RPC infrastructure where configured. It may normalize chain observations into settlement evidence, but it cannot authorize capital movement, create canonical availability, or replace ledger/reconciliation authority.

Production use requires explicit verified capability and secure webhook/observation contracts.

## Stripe

Platform subscription bindings are not scoped by Connect account or organization context. The inbox retains signed events carrying either scope as ignored evidence, including during retries. Supporting these events requires separate account-bound authorization and reconciliation.

**TRANSITION (local, unreleased):** both ingress paths now require an explicit signed-environment binding and fenced v2 processing. The proposed database contract supplies atomic subscription updates, immutable billing bindings and stale-event protection. These dependencies are unapplied; current schema availability must not be assumed. See [Gate 01B release prerequisites](../engineering/proposals/gate-01b/README.md).

Current Stripe source supports governed subscription-billing webhook ingress. It does **not** establish live customer capital funding.

Target USD deposit funding may use Stripe only after a separately reviewed Payments/funding contract is implemented and certified, including customer eligibility, payment creation, signed webhook ingestion, failure/refund handling, ledger posting and reconciliation.

## Crypto deposit providers and networks

A target deposit catalog may include multiple reviewed asset/network pairs. A catalog is not itself a provider-capability claim.

Each pair requires a reviewed address provider, chain observer, webhook/polling strategy, confirmation policy, compliance handling and reconciliation adapter. The API capability registry decides what is exposed to each customer.

## Adapter rules

Every provider adapter must:

- expose Neptlium domain types rather than leak SDK responses into product pages;
- advertise capability by asset, network/rail, environment and operation;
- validate configuration and fail closed;
- preserve Neptlium idempotency and provider idempotency where available;
- verify official webhook/signature contracts before accepting evidence;
- preserve safe provider references and timestamps;
- distinguish submission, observation, settlement and canonical reconciliation;
- normalize errors without leaking secrets;
- support controlled lookup after ambiguous timeouts;
- never silently enable mainnet, execution or unsupported assets.

## Selection rule

Provider selection is capability- and policy-driven, never hard-coded as financial truth in the UI. A configured provider can still be unavailable, degraded, restricted or ineligible for a specific principal, jurisdiction, asset, amount or operation.

## Execution-provider boundary

Execution venues use a separate API-owned execution domain; they do not implement or extend the custody/funding-oriented `CapitalProvider` contract. Execution provider identity is not capability. Provider orders, fills, positions, collateral, account state, stream events, and submission responses remain provider evidence until the applicable Neptlium authorization, reservation, normalization, reconciliation, and canonical financial workflows establish their effect.

The current execution foundation is domain-only and fail-closed. It contains no provider adapter, network transport, credential, signer, execution router, testnet activation, or production execution capability. See [Execution](../financial/EXECUTION.md).

## Canonical provider doctrine

A provider is infrastructure beneath a Neptlium-owned domain. Provider identity never defines product identity, navigation, account ownership, capability, customer state, or canonical financial truth.

```text
Provider
!= Product
!= Capability
!= Account
!= Financial truth
```

The [capability registry](CAPABILITIES.md) owns the current provider inventory, implementation state and environment-specific evidence. Include a concrete repository consumer or connected infrastructure observation before adding a provider.

### Public disclosure classifications

These statements are consumed by Web's legal disclosure checks. See the registry for operational status and prerequisites.

<!-- prettier-ignore -->
| Provider | Category | Public disclosure boundary |
| --- | --- | --- |
| Resend | Communication Infrastructure | Unsupported; no current integration |
| Mercury | Banking Infrastructure | Unsupported; no current integration |
| Stripe | Payment / Billing Infrastructure | Subscription billing ingress; not live Capital funding |

## Domain-specific provider boundaries

Neptlium MUST preserve domain semantics rather than create a universal provider interface.

```text
CapitalProvider
!= ExecutionProvider
!= CommunicationProvider
!= ChainObservationProvider
!= BankingProvider
```

A future provider metadata registry MAY describe provider identity, category, environments, capability declarations, certification, health, disclosure requirements and evidence sources. Such a registry MUST NOT collapse domain-specific contracts or make provider metadata financial authority.

The customer experience follows:

```text
Neptlium UI
    ↓
Neptlium Domain
    ↓
Capability / Router
    ↓
Provider
```

Provider SDKs and provider-native errors MUST NOT become direct customer-component dependencies.

## Capability authority

Every provider-backed capability is fail-closed. The following states are distinct and MUST NOT be inferred from one another:

```text
EXISTS
!= CONFIGURED
!= REACHABLE
!= CAPABLE
!= CERTIFIED
!= ELIGIBLE
!= AUTHORIZED
!= EXECUTED
!= RECONCILED
!= CANONICAL
```

Configuration presence, credentials, provider reachability, a successful observation, or provider-native success never grants financial authority by itself.

## Provider evidence and financial authority

The canonical direction is:

```text
Provider
    ↓
Provider Evidence
    ↓
Normalization
    ↓
Matching / Policy
    ↓
Governed Financial Workflow
    ↓
Ledger Posting where canonical posting criteria are satisfied
    ↓
Reconciliation
    ↓
Canonical Financial Core / Availability
    ↓
Customer Projection
```

Common evidence principles MAY include provider, provider category, environment, domain, operation/source, provider reference, Neptlium correlation identity, observed/received timestamps, provider-native state/reason, payload digest/reference, schema version, and explicit non-canonical authority. Domain-specific evidence remains domain-specific; communication delivery evidence, chain observations, funding evidence and execution evidence are not semantically interchangeable.

The following are explicit invariants:

- Stripe state is not Capital truth.
- Circle balance is not a Neptlium Capital balance.
- Alchemy observation is not a ledger posting.
- A future Mercury bank balance is not a Neptlium Treasury ledger.
- Hyperliquid or Aster collateral is not Neptlium Capital.
- Execution-provider positions are not canonical portfolio ownership.
- Execution fills are not ledger settlement.
- `FILLED != RECONCILED`.

Provider evidence can affect canonical financial state only through the applicable governed workflow.

## Provider disclosure

Provider identity is customer-visible only when materially necessary for legal, custody, execution-venue, payment-method, transaction-record, or equivalent disclosure. Required disclosure MUST remain accurate but MUST NOT create provider-branded product architecture.

Authorized Admin/operator experiences MAY expose richer provider diagnostics such as provider, environment, capability, health, provider account/reference, native state/reason, evidence state, correlation IDs and reconciliation state.

Ordinary customer experiences receive normalized Neptlium state. Provider-native state/error flows through domain normalization and an internal Neptlium state/error before customer presentation. The ordinary customer-state vocabulary is `AVAILABLE`, `EMPTY`, `PENDING`, `RESTRICTED`, `UNAVAILABLE`, `FAILED`, plus loading where appropriate.

## Provider-neutral experience invariant

Replacing a provider MUST NOT require a new Neptlium identity, account model, primary navigation, customer financial-state vocabulary, visual system, or financial-truth model.

Provider brand colors and visual grammar MUST NOT become Neptlium application theme semantics. Provider identity may appear in a materially required disclosure or entity context without becoming the surrounding product identity.

## Infrastructure ownership and recovery

| Integration                | Owning boundary                                           | First recovery evidence                                                                                                                                                                                              |
| -------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub                     | Repository, CI and review controls                        | Check the exact candidate SHA, applicable workflows and protected-branch review state in [GitHub governance](../engineering/GITHUB_GOVERNANCE.md).                                                                   |
| Vercel                     | Independent application builds, runtime scope and domains | Check project, target, deployment SHA, alias and protected Preview bindings in [Vercel operations](../operations/VERCEL.md).                                                                                         |
| Supabase                   | Auth and PostgreSQL                                       | Check exact project, key class and credential scope, then confirm migration and recovery state through the [database guide](../../supabase/README.md).                                                               |
| Stripe, Circle and Alchemy | API integrations and provider evidence                    | Use the [capability registry](CAPABILITIES.md) and [incident workflow](../operations/OPERATIONS.md). Confirm environment and request correlation before retrying. Preserve event and ledger reconciliation evidence. |
| Resend                     | Unsupported as a current application integration          | Verify the configured Supabase Auth mail path independently. Use [authentication email guidance](AUTH_EMAILS.md) for delivery evidence.                                                                              |

For replacement, map current consumers, evidence schemas and feature gates first. Keep the normalized domain contract stable, certify isolation in Preview, and review data continuity and rollback before turning on the replacement.

## Stripe — reported live-account inspection, 2026-11-30

Source: executive-supplied direct inspection record; not independently refreshed in this change. Display name Neptlium, US individual account, software merchant category MCC 5734, website neptlium.com; charges and payouts enabled, details submitted. Display name is not verified registered legal identity. Account identifier intentionally omitted from repository pending confirmation of restricted access.

Reported active capabilities (19): crypto, Link, cards, US ACH, Pay by Bank, transfers, Cash App Pay, Amazon Pay, Affirm, Klarna, Afterpay/Clearpay, Canadian bank debit, Bancontact, BLIK, EPS, MB WAY, Pix, Satispay, app distribution. Cartes Bancaires pending.

Four live payment-method configurations reported. Account default enables Crypto, Link, cards, Apple Pay, Google Pay, Cash App Pay, Amazon Pay, Affirm, Klarna, Bancontact, BLIK, EPS, MB WAY, Pix and Satispay. Crypto unavailable/disabled in three application-associated configurations. Account capability is not universal checkout eligibility; verify configuration, currency, location, use case and transaction type.

Outstanding: past-due identity verification, legal identity, permitted commercial scope and merchant category, explicit funding eligibility and settlement destination. Default USD payout destination reported as The Bancorp Bank, status new; Bluevine ownership/mapping unverified. Charges/payouts enabled does not guarantee continuing availability. Refresh via authorized read-only inspection before PAY-01 and release. Do not change live settings or activate funding. See [Pay](../product/PAY.md). Recover by verifying environment, provider references, signed evidence and bank receipt; do not retry ambiguous financial operations blindly.

## Superseding provider policy — 2026-12-01

Circle retirement is mandatory: no active or planned dependency, no release prerequisite. Earlier Circle sections describe historical source and evidence, not approved future architecture. Audit source, configuration, lockfiles, routes, tests, migrations, external bindings and outstanding obligations before removal. Preserve immutable migrations, financial records and recovery evidence. No external credential/account deletion or asset movement without verified safety and authority. Alchemy is primary blockchain infrastructure; Stripe is primary commercial payments. Neither confers custody or customer funding authority. Supabase remains canonical identity and persistence; GitHub, OpenAI and Vercel cloud engineering; Resend transactional communications subject to verified integration; Bluevine banking relationship unverified for settlement.

Preferred Stripe candidate supersedes the previously reported alternate account as a selection decision, not a capability transfer. Executive-supplied historical evidence: US individual, MCC 7399, descriptor NEPTLIUM, USD Bancorp payout institution, charges/payouts enabled, personal identity reported verified but individual.verification.document_live_capture outstanding, 16 active capabilities, Link/cards/US ACH/Pay by Bank active, crypto preference enabled but capability pending and checkout unavailable. Account identifier omitted pending restricted storage. Refresh exact preferred account; do not substitute another account to evade verification. Existing hourly crypto monitor should be reused. Reported USDC address requires ownership/network/purpose verification. No live configuration or financial activation from this record.

## Direct provider refresh — 2026-12-01
Preferred live Stripe account independently matched connector selection and GET /v1/account. Crypto active; default configuration crypto available true/preference on and Link available true/on. Charges/payouts enabled; personal identity verified; live document capture currently and past due; disabled reason null. USD Bancorp payout account status new; legal ownership, Bluevine mapping and USDC address unverified. No financial authorization inferred.
Alchemy institutional application independently retrieved with Ethereum, Base, Arbitrum, Polygon, Optimism, Solana and other main/test networks configured. Production Base observation webhook inactive (TOO_MANY_ERRORS). Treat monitoring as unavailable until ingress diagnosis, credential hygiene and controlled verification; no reactivation performed. RPC, wallet and signing readiness not certified.

### 2026-12-01 — Preferred Stripe live verification refresh

Read-only inspection of the previously designated merchant confirmed charges and payouts enabled, personal identity verified, default crypto and Link available with preference on. The document_live_capture requirement remains currently due, eventually due and past due; pending verification and errors are empty, disabled reason null. GET /v1/crypto/deposit_addresses returned an empty list with has_more false. No receiving address, network, ownership or settlement relationship was established by this endpoint. Commercial checkout remains distinct from customer funding authority. No provider mutation or funds movement performed.

### Stripe crypto onramp preparation

An isolated server-only prefill boundary is prepared for USDC/Base. It builds locked Stripe wallet parameters only for an authenticated owner's authorized funding intent with an active matching deposit route. This is not a live onramp integration, nor a provider or custody approval. Session minting, durable ownership mapping, provider-event verification, independent delivery evidence, reconciliation and release remain separate gates. See [Funding](../financial/FUNDING.md#stripe-crypto-onramp--proposed-integration-2026-12-16).

### Stripe inbox identity checks

For platform subscription changes, validate the event resource type and mode and any expanded customer or subscription objects before generating a command. An expanded Checkout subscription must agree with the session customer when supplied. Older snapshots without expansions remain supported. Contradictions fail on first delivery and on inbox recovery.

### Provider management write rehearsal

The [database candidate](../financial/provider-journal-candidate.sql) and unmounted SupabaseWriteJournal implement a one-use claim for the existing Privy policy and Alchemy configuration operations. No production migration, endpoint, operator enrollment or provider activation is included.

A separate approval channel must derive the approver from a verified Supabase session at AAL2. Approval binds one active executor principal, environment, operation, request ID, exact UTF-8 payload digest and expiry of at most 15 minutes. Deployment must bind one database to one environment and ensure each adapter is fixed to the approved provider account and target. Neither the service credential nor browser roles receive approval or reconciliation grants. Only the isolated test assigns those privileges.

The service submits a fresh UUID with the claim. A unique journal entry admits one caller. Only that fence can record completion. A lost claim response, provider timeout or failed finish does not authorize replay. Preserve the original request ID. Stop the worker and verify that no external call remains in flight before investigating the provider's authoritative state. A third authorized principal records applied or not applied with a digest of retained evidence. The original request stays consumed. Never infer failure from a missing response or retry by inventing a new ID.

Before rollout, require separate review of operator provisioning and revocation, evidence retention, worker isolation, provider-side idempotency, outstanding-claim monitoring and the protected approval channel. A database fence cannot cancel an external request. If evidence is missing, leave the claim unresolved and keep that operation paused. Run the disposable PostgreSQL rehearsal with the same local environment as the Treasury authorization tests.

### Observation rechecks and on-ramp route changes

The Alchemy inbox consumer can compare a stored observation with a fresh read. Block, route, amount or transfer drift and declining confirmations require review. The helper neither replaces historical observations nor posts corrections. RPC failures leave the check incomplete. There is no scheduler in this change.

The Stripe sandbox revalidates the funding route after session creation and after binding, before exposing a client secret. A changed route blocks release. Investigate any existing session before retrying. These separate reads do not provide atomicity across Stripe and PostgreSQL.
