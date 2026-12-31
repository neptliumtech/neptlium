# Neptlium Product Constitution

**Status:** Authoritative
**Scope:** Product identity, boundaries, principles, and long-term platform direction

## Product

Neptlium is a solutions-led financial technology company. It serves individuals and institutions through commercial solutions, partnerships and a capital operating platform.

Executive direction prioritizes customer outcomes, distribution, institutional relationships, revenue and sustainable growth. Reuse established providers, licensed financial infrastructure and suitable open-source software where commercially, legally and technically appropriate. Build proprietary infrastructure where Neptlium owns the authority, security, differentiation or correctness.

| Decision                                      | Owning evidence                                                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Corporate strategy and commercial positioning | Executive direction and the [Public Web contract](../../apps/web/AGENTS.md)                                                        |
| Durable product names and boundaries          | [Product hierarchy](HIERARCHY.md) and [surface inventory](SURFACES.md)                                                             |
| Implemented software                          | Current source, tests, configuration and migrations                                                                                |
| Provider support and operational availability | [Provider authority](../platform/PROVIDERS.md), [capability registry](../platform/CAPABILITIES.md) and authorized runtime evidence |
| Financial and regulatory authority            | Applicable domain contracts, verified legal and contractual authority, and governed operational evidence                           |

> Every movement has authority. Every position has evidence.

The current Web proposition is **Capital, intelligently managed.** Executive direction governs public positioning and audience language.

Neptlium is not defined by a single asset class, blockchain, authentication vendor, database, custody provider, payment rail, or execution venue. Provider systems extend Neptlium capabilities; they do not become Neptlium's domain authority.

## Application boundaries

- `apps/web` → `neptlium.com` — public institutional marketing and information.
- `apps/app` → `app.neptlium.com` — canonical authenticated customer application for Personal and Business. Business consolidation is the target.
- `apps/treasury` → `treasury.neptlium.com` — existing organization-facing Treasury application during migration.
- `apps/admin` → `admin.neptlium.com` — role-gated operations and control environment.
- `apps/api` → `api.neptlium.com` — authentication verification, authorization, product state, provider, ledger, webhook, audit, and reconciliation boundary.

The browser is an interaction surface, not the privileged financial control plane.

## Identity

Supabase Auth is the sole active authentication, browser-session, recovery, and account identity provider for customer and operator surfaces.

Neptlium financial ownership is attached to a stable internal principal:

Supabase Auth identity → Neptlium principal → authorization and financial ownership.

Changing or evolving authentication infrastructure must never rewrite canonical financial history, balances, ownership UUIDs, audit attribution, provider evidence, or ledger records.

Supabase service-role access remains server-side infrastructure authority and is never browser authentication or customer financial authority.

## Capital universe

Neptlium may support multiple capital classes as infrastructure and verified provider capability mature. Product architecture may include digital assets, fiat, private-company interests, public-market positions, and other capital classes.

No operational or public surface may claim a specific asset, network, custody rail, execution rail, deposit method, withdrawal method, or jurisdictional capability merely because it appears in target architecture.

## Capital Account

Capital Account is the primary funding and capital-movement workspace.

Target structure:

- Overview
- Deposit
- Withdraw
- Transfer
- Activity

Funding and movement become canonical only after server authorization, provider evidence where applicable, ledger posting, and reconciliation.

## Treasury

Treasury is a Business capability for operational liquidity and capital readiness. It distinguishes available, reserved, committed, pending, restricted, and required capital. It consumes governed/reconciled state rather than simply mirroring provider balances.

## Portfolio and Investments

Portfolio is the dedicated digital asset experience for holdings, asset details, valuation and exposure. Investments is a separate financial product for discovery, company research, enrollment and positions. Research, observed prices, offers, enrollment and reconciled ownership are distinct states.

## Allocation

Allocation is the governed capital-intelligence and decision layer. Modeling, proposal, review, approval, reservation, submission, settlement, and reconciliation remain distinct stages.

AI may assist interpretation and modeling. AI must never silently authorize or move customer capital.

## Financial truth

Neptlium must never fabricate factual claims about balances, holdings, returns, transactions, customers, execution, settlement, reconciliation, provider capability, custody, or regulatory status.

Operational state must distinguish at minimum where applicable:

- canonical
- provider-observed
- modeled
- proposed
- pending
- reserved
- restricted
- unavailable
- settled
- reconciled

Unknown is not zero. Pending is not settled. Provider evidence is not automatically canonical Neptlium financial truth.

## Ledger and control principles

Canonical financial operations must preserve:

- append-only financial history;
- precise asset amounts;
- idempotency;
- durable business references;
- authentication and authorization;
- ownership validation;
- reservations and holds where applicable;
- auditable lifecycle transitions;
- reversals or compensating entries instead of destructive financial-history edits;
- provider evidence separated from canonical state;
- reconciliation.

## Annual membership

The approved annual catalogue is Essential (free), Premium ($600), Private ($1,500), Signature ($2,500) and Institutional (custom terms). These prices establish display vocabulary and catalogue values. Active offers, purchase, renewal, billing, eligibility and feature grants require approved terms and separate authorization.

Resolve entitlement from an effective server-owned grant for the owner and feature. A billing event or a legacy plan label is evidence for review. An entitlement does not establish access to assets or authorize a regulated activity.

## Provider principle

Examples of infrastructure dependencies may include Supabase, Stripe, Circle, Alchemy, and future reviewed providers. They remain replaceable adapters around stable Neptlium primitives.

Configuration is not capability. Capability is not authorization. Provider success is not settlement. Browser completion is not canonical financial movement.

Providers supply rails. They never become Neptlium's canonical financial truth. Neptlium owns identity, the customer relationship, capital state, ledger consequence, portfolio context, treasury context, authority, activity, records, reconciliation and governance.

## Security principle

Financial convenience must never override financial correctness. Neptlium fails closed when identity, authority, ownership, provider state, policy, reconciliation, or execution evidence cannot be established safely.

Privileged credentials never belong in clients. Administrative status edits must not manufacture financial truth.

## Design doctrine

Neptlium uses the **Capital Precision** design doctrine:

**Precision · Restraint · Depth · Certainty**

Marketing can be cinematic and category-defining. The authenticated product should be calm, information-first, mobile-excellent, and operationally clear. Visual sophistication exists to improve comprehension rather than decorate financial complexity.

## Evolution rule

New assets, providers, funding rails, identity capabilities, and execution systems should extend stable Neptlium primitives rather than redefine them.

Every product decision should improve understanding, control, financial correctness, operational capability, security, or auditability without silently weakening another.
