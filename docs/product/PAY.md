# Neptlium Pay

**Status:** Product and architecture definition. No execution capability is activated by this document.

Neptlium Pay is the payment and collection interface of the Neptlium Capital Operating Platform.

Its initial conceptual primitives are **PAY**, **REQUEST**, **LINKS**, and **RECORDS**.

`apps/pay` owns the payment experience and public presentation boundary. `apps/api` and the existing canonical financial domains own server-side authentication, authorization, policy, provider isolation, financial lifecycle, ledger consequence, settlement evidence, reconciliation, and audit according to their existing contracts.

Pay does **not** own canonical ledger truth, canonical balances, reconciliation authority, provider secrets, compliance authority, or the ability to promote provider observations into financial truth.

A public payment token or UI completion state is presentation evidence only. Payment authorization, provider submission, settlement, ledger posting, and reconciliation remain distinct governed states. No Pay primitive may imply that provider configuration or source presence means a live payment capability.

This document does not implement Pay functionality or activate Stripe, Circle, Mercuryo, or any other provider.

## Registered P2 mission — Unified Payments, Checkout & Authorized Funding

Begin after Capital and Web Production acceptance. Proposed branch feat/pay-stripe-collections; reconcile existing branches and November 29 audit before creating it. Keep non-executing cross-chain work separate unless reviewed justification exists.

One application, four capability areas: Checkout (eligible commercial links, hosted checkout, invoices, subscriptions, immutable prices, receipts and refunds); Express (eligible Stripe Link and saved methods, secure return and history); Funding (ownership-bound intents, eligible rails, status and reconciliation, disabled until authorized); Dashboard (authorized merchant records and operations). Never store raw card credentials. Reuse existing Stripe ingress and API domain primitives.

Commercial revenue and customer funds require distinct intent types, accounting, policies and settlement. Merchant capability is not custody, investment funding or money transmission authorization. Crypto checkout, on-ramp, direct deposits, custody, settlement and payouts are distinct. Alchemy observation is not settlement authority. Server-owned amounts, exact units, deterministic idempotency, durable evidence, balanced postings, refund limits and compensating reversals remain API-owned.

Settlement stages: initiation, authorization, capture, provider balance availability, payout initiation, payout completion, verified bank receipt, final reconciliation. Redirects are not confirmation; payout completion is not bank receipt. Approved statement reconciliation may substitute for unavailable bank API.

| Gate | Objective |
| --- | --- |
| PAY-01 | Provider ownership, requirements, accounting and permitted scope |
| PAY-02 | Sandbox Checkout and payment links |
| PAY-03 | Authenticated merchant operations |
| PAY-04 | Reusable Link-enabled checkout |
| PAY-05 | Eligible stablecoin checkout |
| PAY-06 | Funding architecture and separately authorized routes |
| PAY-07 | Settlement, reconciliation and reporting |
| PAY-08 | Docs, Status, Capital, Treasury and Admin integration |
| PAY-09 | Security, financial and rendered certification |
| PAY-10 | Conditional release and controlled live activation |

All gates NOT RUN for this mission. Provider evidence and blockers: [Providers](../platform/PROVIDERS.md). No live activation authorized by this document.

## Superseding PAY gate sequence — 2026-12-01

PAY-01 repository, merchant ownership and provider audit; PAY-02 unified architecture and API contracts; PAY-03 commercial Checkout and links; PAY-04 Link continuity; PAY-05 products, subscriptions, invoices and customers; PAY-06 webhooks and durable records; PAY-07 refunds, settlement and reconciliation; PAY-08 eligible Stripe Crypto and Alchemy; PAY-09 ecosystem integration; PAY-10 security, independent review and controlled release. This sequence replaces the earlier gate numbering. Unaffected commercial engineering must not wait for Crypto approval. Circle is retired from target architecture. Investment deposits remain disabled until separately authorized.

## PAY provider checkpoint — 2026-12-01
Preferred live merchant Crypto capability active and default configuration available/on, Link available/on, independently verified. Live document capture past due; merchant eligibility, settlement ownership and USDC address purpose remain gates. Alchemy Base observation webhook inactive after too many errors. No funding, custody or live transaction activation. Continue sandbox commercial implementation after P0 acceptance.

### Commercial membership decision NXN-COM-001 — TRANSITION, 2026-12-06

The approved annual USD catalog is Essential (free), Premium ($600), Private ($1,500), Signature ($2,500) and Institutional (custom contract). The API's proposed `GET /v1/billing/plans` is a read-only catalog with purchases explicitly disabled. Stripe inactive draft products/prices were created for Premium, Private and Signature; annual billing and lookup keys `neptlium_premium_annual_v1`, `neptlium_private_annual_v1`, `neptlium_signature_annual_v1` were independently verified. Do not map existing Free/Pro/Elite subscription records to the new plans by implication. Legacy catalog and subscription records remain untouched. The owner confirmed no current sales tax/VAT/GST collection; Stripe Tax itself is pending and not configured. Confirm applicable obligations before activation. No customer was enrolled or charged.

Essential does not require a payment. Institutional pricing is separately contracted. Personal investment eligibility and objectives are separate; membership does not grant custody, investment execution, automatic returns or a route to release existing customer funds. No production purchase link is authorized by the catalog. Release requires reviewed entitlement/storage binding, approved commercial checkout, provider eligibility, tax review and controlled rollout.
