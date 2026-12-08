# Neptlium Authenticated Application

**Application:** `apps/app`
**Domain:** `app.neptlium.com`

[Capital coverage and evidence](CAPITAL_COVERAGE.md) records route ownership, acceptance status, and dependencies. See [Wealth Level 3 acceptance](WEALTH_LEVEL_3_ACCEPTANCE.md) for the integrated candidate and its release gates.

## Purpose

The authenticated application is the individual Neptlium Wealth experience, built on the Capital financial domain. The [hierarchy](HIERARCHY.md) records which identifiers keep the Capital name. It presents the customer's portfolio, available capital, supported investment discovery, activity and account controls while preserving the authority and evidence boundaries beneath the interface.

The browser is an interaction and projection surface. It is never an independent source of financial truth.

## Identity boundary

Supabase Auth is the sole active customer authentication and browser-session authority.

- Root/auth surfaces use Neptlium-owned Supabase Auth forms and session helpers.
- Session refresh protects authenticated routes.
- Server components and actions use Supabase server-session APIs.
- The API client sends the current Supabase access token to `api.neptlium.com`.
- Service-role credentials never enter the browser.
- No retired-provider session bridge is part of the active application.

First authenticated entry resolves the verified Supabase Auth subject to the stable Neptlium principal. Existing principal continuity is preserved by forward migration; new users continue through governed provisioning/onboarding.

## API and authorization boundary

`apps/api` owns privileged financial authority: token verification, principal resolution, ownership, roles, idempotency, provider isolation, canonical ledger operations, policy, audit, and reconciliation.

Supabase Auth authenticates. It does not become the canonical financial owner, role database, compliance authority, or ledger authority. Those remain Neptlium domain concerns attached to the stable principal.

## Product-state contract

Loading, confirmed zero, unavailable, error, pending, reserved, allocated, provider-observed, settled, and reconciled states are distinct.

- Unknown is not zero.
- Unavailable is not `$0`.
- Pending is not settled.
- Authorization is not execution.
- Provider confirmation is not ledger posting or reconciliation.
- Executed is not necessarily reconciled.
- A browser success screen is not proof that funds moved.

If evidence is unavailable, the UI renders a truthful unavailable/unknown state instead of inventing a value, chart, position, return, allocation, or provider status.

## Authenticated product system

The authenticated product is deliberately restrained and information-first. Product UI does not use decorative financial curves, neon crypto styling, or marketing-scale typography to imply financial truth.

The dashboard layout owns one shared authenticated bootstrap projection. Overview, Portfolio, Invest, Capital, Activity and supporting account surfaces consume that shared snapshot so navigation is immediate and one unavailable projection does not blank unrelated account state. The snapshot refreshes in the background while the customer remains active.

Ordinary investor UI maps internal lifecycle and capability detail into customer presentation states: EMPTY, AVAILABLE, PENDING, RESTRICTED, UNAVAILABLE and FAILED, with LOADING while data is being fetched. Authoritative empty is distinct from unavailable, and unavailable state is never rendered as a confirmed zero. Raw provider and domain states remain available to diagnostics and operational surfaces.

Desktop hierarchy:

- Overview
- Portfolio
- Invest
- Capital
- Activity
- Account
  - Help & Support
  - Settings

Mobile primary navigation:

- Overview
- Portfolio
- Invest
- Activity
- More

`More` exposes personal Capital actions, Allocation, Companies, Documents, Notifications and Settings. Treasury is not part of individual navigation; its separate organization onboarding may be offered contextually. The mobile product does not duplicate the desktop sidebar as a drawer.

## Surface responsibilities

### Overview

Answers the immediate questions: "What is my capital position? What can I invest? What changed?" It prioritizes portfolio value when available, available capital, performance, investments and recent activity. Add funds, Invest, Transfer and Withdraw remain explicit actions. Add funds always enters the Capital funding flow, which determines available methods from authoritative capability state. Transfer and withdrawal remain capability-driven and do not imply availability when state is unknown.

### Capital

Presents canonical customer capital and its available, reserved, and pending states. Asset values remain separated when there is no authoritative cross-asset conversion basis.

### Portfolio

Presents reconciled investment valuation and positions when the canonical portfolio projection supports them. Missing valuation, performance history, allocation, or positions remain explicitly unavailable; the UI never substitutes decorative charts or fabricated zeros.

The individual Portfolio information architecture is **Overview → Positions → Allocation → Performance → Income → Documents**. These sections may coexist on one responsive route until the available record volume justifies dedicated child routes. Capital balances are not automatically investment positions, public research coverage is not ownership, and a recorded position is not a valuation without the required pricing and reconciliation evidence.

### Allocation

Presents the governed lifecycle as distinct MODEL → REVIEW → APPROVE → RESERVE → EXECUTE → RECONCILE responsibilities. Modeled or approved state never implies execution or reconciliation.

### Companies

Represents authenticated investment entities and customer exposure only when authoritative account context exists. Public company research remains separate so research coverage cannot be mistaken for a portfolio relationship.

Company Intelligence accepts an SEC ticker, issuer name or CIK. A ticker detail preserves the selected listing class and the corresponding reported exchange. Unavailable SEC records, unmatched issuers and partial comparison results are distinct. An unavailable comparison never converts missing financial facts into a zero or hides another successful comparison. These records remain public research, separate from the customer's portfolio.

The partial comparison state was verified with real local authentication and synthetic SEC responses. [Mobile evidence](evidence/capital-research/company-partial-390.png) · [Desktop evidence](evidence/capital-research/company-partial-1440.png)

### Invest

Provides the individual discovery entry point. It exposes only opportunities, terms, documents, risks and eligibility supported by current product data. Planned categories are never presented as current inventory.

An investment opportunity cannot appear as available until its strategy, terms, documents, material risks and account eligibility can be presented truthfully. Company Intelligence may support evaluation, but it is research context rather than an offer, recommendation, allocation instruction or proof of portfolio ownership.

### Records and Settings

Activity, Documents, Notifications, and Settings preserve API authority while sharing the authenticated bootstrap. Mutation actions such as downloads, notification acknowledgement, and authentication controls retain their governed server/action boundaries.

## Deposit architecture

Deposit is a first-class workflow. The server contracts are defined in [Funding](../financial/FUNDING.md).

The product must never expose a crypto address, fiat funding method, asset/network combination, or Stripe flow unless the API reports a verified capability for the current user and environment.

## Governing rule

`apps/app` communicates state and requests governed work. Consequential financial state becomes canonical only after server authentication, authorization, durable evidence, posting, settlement where applicable, and reconciliation.
