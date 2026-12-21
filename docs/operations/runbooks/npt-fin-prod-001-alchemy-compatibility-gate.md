# NPT-FIN-PROD-001 — Alchemy production ingress compatibility gate

Status: BLOCKED pending source remediation, provider schema confirmation and independent review.
Baseline: main `a8976fa78ec4a520cb86bcaeb9e61bc4e713ac4b`.
Candidate: PR #225, based on older main and currently conflicting. Do not merge as-is.

## Verified evidence

- Current main `apps/api/src/app.ts` rejects `POST /v1/webhooks/alchemy` with HTTP 503 outside `NODE_ENV=test`.
- `apps/api/src/alchemy-observation.ts` accepts only `ADDRESS_ACTIVITY` with `event.activity`.
- `apps/api/src/alchemy-inbox-consumer.ts` consumes that same address-activity contract.
- The configured Base Mainnet Alchemy Notify webhook is `GRAPHQL`, inactive, and marked `TOO_MANY_ERRORS`. Its endpoint is `https://api.neptlium.com/v1/webhooks/alchemy`.
- These observations do not prove the deployed API commit or exact provider failure cause. Obtain sanitized delivery samples and deployment provenance.

## Required implementation decisions

1. Verify the actual GraphQL payload schema, configured query, signature header, delivery headers and retry semantics against Alchemy documentation and sanitized evidence. Never record signing secrets.
2. Choose **one** supported production path: a signed GraphQL ingress adapter with separate validated contract, or an explicitly approved Notify configuration change to ADDRESS_ACTIVITY. Do not silently reinterpret GraphQL events as address activity.
3. Keep the existing 503 until the replacement ingress has verified raw-body HMAC, body-size limits, network and webhook binding, durable inbox transaction, duplicate fencing and safe failure responses.
4. Resolve chain evidence independently: Base chain ID 8453, canonical USDC contract, transaction receipt, block hash, log index, confirmations, reorg and retry handling. Notify is observation evidence, not ledger posting authority.
5. Implement recovery of missed events, replay audit trail and TEST/LIVE separation. Reconcile with #285 append-only migration history; never edit a migration already applied.
6. Validate the Vercel API route maps to the intended server handler, and verify the exact deployed SHA before changing provider configuration.

## Acceptance matrix

- Correct signature and valid schema: durable acceptance exactly once.
- Invalid signature, altered raw body, wrong network/webhook ID, malformed schema: reject without persistence.
- Duplicate and concurrent delivery: one canonical inbox record and deterministic acknowledgement.
- Storage outage: fail closed with retryable response; never acknowledge unpersisted events.
- Wrong chain, wrong USDC contract, removed log, stale or conflicting block hash: no balance posting.
- Out-of-order events and replay: deterministic idempotency and auditable recovery.
- TEST events: never mutate LIVE subscriptions, balances, entitlements or ledger.
- Exact-head CI, security tests, Blacksmith independent verification and eligible human approval before any merge.

## Authorization boundaries

This document authorizes no production database migration, deployment, webhook reactivation, secret rotation, permissions change or real-money transaction. Obtain separate explicit approval for each consequential operation. Do not expose webhook signing material in CI logs, issues, PRs or artifacts.
