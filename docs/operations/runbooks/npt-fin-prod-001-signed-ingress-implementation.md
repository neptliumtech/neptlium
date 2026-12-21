# NPT-FIN-PROD-001 — Alchemy signed ingress implementation checkpoint

Branch: `fix/provider-ingress-membership-readiness-20261206`. This is a development candidate, not a production release.

## Implemented

- `src/alchemy-ingress-contract.ts` verifies Alchemy HMAC against the raw bytes before JSON parsing, limits request size to 1 MiB, enforces configured webhook identity, Base network, and the ADDRESS_ACTIVITY schema, and binds event ID to the signed payload.
- `src/app.ts` has a production-capable, **disabled by default** address-activity path behind `ENABLE_ALCHEMY_ADDRESS_ACTIVITY_INGRESS=true`. It also requires the production environment, configured webhook ID and signing key. It persists signed evidence through the existing repository interface, returning 202 only on persistence and handling duplicates.
- `test/alchemy-ingress-contract.test.mjs` adds positive and negative signature, body, schema, network and identity cases.
- Existing TEST-mode injected verifier behavior is retained.

## Explicit blockers

1. Alchemy's currently configured production Notify webhook is GRAPHQL, not ADDRESS_ACTIVITY. **Do not enable this flag** for the existing webhook. Either implement a separately tested GraphQL adapter based on a verified sanitized payload contract or obtain separate approval to change the provider webhook type.
2. This candidate does not prove durable idempotency in the hosted database, replay completeness, chain-finality handling, reorg safety, CI success, or compatibility with the active production API. Complete these gates before promotion.
3. PR #225 is conflicted against main; reconcile #285 migration history and exact current main without editing applied migrations.
4. Independently verify exact-head CI and human acceptance. A workflow startup failure is not a test pass.
5. Verify any existing signing secret is securely managed and rotate if required through a separately authorized procedure.

## Production policy

Never enable the ingress flag, reactivate Alchemy Notify, apply a migration, deploy, merge or perform live financial transactions without separate explicit authorization and independent review.
