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

**TRANSITION (local, unreleased):** ingress binds webhook identity, event type and network. An unscheduled read-only Base USDC consumer validates receipt/log/block and route evidence before proposed durable observation storage. This does not establish settlement or available capital. See [Gate 01B dependencies](../engineering/proposals/gate-01b/README.md).

Alchemy is observation/RPC infrastructure where configured. It may normalize chain observations into settlement evidence, but it cannot authorize capital movement, create canonical availability, or replace ledger/reconciliation authority.

Production use requires explicit verified capability and secure webhook/observation contracts.

## Stripe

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

### NPT-ARCH-001 — owner-approved target, 2026-12-16

The owner adopts a **Stripe-first, Alchemy-first, provider-extensible** financial infrastructure strategy. This extends the 2026-12-01 policy; it does not revive Circle, replace existing domain contracts, establish a new product, or certify any financial capability.

- **Stripe:** preferred commercial payment and billing infrastructure, and the first candidate for dedicated fiat-to-crypto [Crypto Onramp](https://docs.stripe.com/crypto/onramp). Evaluate separately approved bank rails, payouts, Treasury and Issuing within their respective product contracts. Ordinary stablecoin merchant checkout, live account capability and billing ingress are not authorization to fund a customer Capital account.
- **Alchemy:** preferred blockchain connectivity, RPC and transaction observation infrastructure. Wallet/address provisioning or signing/custody requires a separately reviewed destination, ownership, segregation and signing boundary. Alchemy observations never constitute ledger postings.
- **Base:** initial target network for native USDC and native ETH, with each exact asset/network/operation certified separately. Maintain Base mainnet/Base Sepolia, provider live/test, and deployment isolation. Other approved catalog pairs remain possible, not presumed available.
- **Supabase:** sole authentication provider and existing PostgreSQL persistence. Neptlium's API retains principal authorization, intents, policy, provider routing, trusted evidence matching, ledger posting, audit and reconciliation.
- **Additional providers:** retain an open, governed extension path through existing domain-specific adapter contracts. Topper by Uphold is a research candidate for verified conversion, geographic, destination, commercial or off-ramp gaps; it is not a live integration, release prerequisite or new approved implementation. Do not introduce a universal provider interface or competing ledger, account, identity, custody or product model.

Provider selection remains server-side by approved operation, asset/network, provider environment, principal and jurisdiction eligibility, destination, quote/cost, limits, health and risk. Avoid unconditional fallback or retry of an ambiguous financial operation; resolve its outcome and reconcile first. Retain provider-independent customer identity, normalized state, audit and financial truth, with material provider and fee disclosures.

Before activating an onramp, independently verify provider approval and permitted customer-funding/destination model, exact asset/network pairs, territorial coverage, limits, fees and quote expiry, payment and refund/dispute responsibilities, wallet ownership and custody obligations, and environment-specific evidence. The [Onramp API](https://docs.stripe.com/api/crypto/onramp_sessions/create) documents Base and USDC/ETH parameters; individual enum membership does not prove a supported pair or account entitlement. Stripe handles its own onboarding and transaction compliance, not all Neptlium obligations. Crypto-to-fiat selling, stablecoin payouts, Treasury and Issuing are separate capabilities and must not be inferred from onramp access.

**CURRENT evidence (2026-12-16):** connected live Stripe account read-only inspection confirmed the US account has charges and payouts enabled, details submitted, active card/ACH/crypto payment capability, and no currently due or past-due account requirements. No dedicated Crypto Onramp approval field was returned. Stripe describes Onramp as a separately approved preview product; the approval dashboard requires authenticated access. Onramp eligibility, permitted funding scope, Base USDC/ETH combinations and production certification are BLOCKED pending direct approval and controlled verification. See [capability registry](CAPABILITIES.md) and [funding architecture](../financial/FUNDING.md).

**TRANSITION:** preserve the NPT-GOV-001 consolidation sequence, existing provider ingress and migration recovery, and the single Wealth integration candidate. This owner-approved target is not permission to open overlapping implementation PRs, change credentials or provider settings, submit an Onramp application, perform financial execution, migrate hosted databases or deploy.

## Direct provider refresh — 2026-12-01
Preferred live Stripe account independently matched connector selection and GET /v1/account. Crypto active; default configuration crypto available true/preference on and Link available true/on. Charges/payouts enabled; personal identity verified; live document capture currently and past due; disabled reason null. USD Bancorp payout account status new; legal ownership, Bluevine mapping and USDC address unverified. No financial authorization inferred.
Alchemy institutional application independently retrieved with Ethereum, Base, Arbitrum, Polygon, Optimism, Solana and other main/test networks configured. Production Base observation webhook inactive (TOO_MANY_ERRORS). Treat monitoring as unavailable until ingress diagnosis, credential hygiene and controlled verification; no reactivation performed. RPC, wallet and signing readiness not certified.

### 2026-12-01 — Preferred Stripe live verification refresh

Read-only inspection of the previously designated merchant confirmed charges and payouts enabled, personal identity verified, default crypto and Link available with preference on. The document_live_capture requirement remains currently due, eventually due and past due; pending verification and errors are empty, disabled reason null. GET /v1/crypto/deposit_addresses returned an empty list with has_more false. No receiving address, network, ownership or settlement relationship was established by this endpoint. Commercial checkout remains distinct from customer funding authority. No provider mutation or funds movement performed.

### Stripe crypto onramp preparation

An isolated server-only prefill boundary is prepared for USDC/Base. It builds locked Stripe wallet parameters only for an authenticated owner's authorized funding intent with an active matching deposit route. This is not a live onramp integration, nor a provider or custody approval. Session minting, durable ownership mapping, provider-event verification, independent delivery evidence, reconciliation and release remain separate gates. See [Funding](../financial/FUNDING.md#stripe-crypto-onramp--proposed-integration-2026-12-16).
