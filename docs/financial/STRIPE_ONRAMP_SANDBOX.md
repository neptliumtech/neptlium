# Stripe onramp candidate

Status: sandbox source only; no HTTP mutation route, hosted migration, provider approval or live enablement.

- The signed-in principal and authorized TEST funding intent select an active USDC/BASE route server-side. The request cannot select the destination address, asset, network or provider environment.
- Reserve one immutable intent/destination association in the sandbox database. The SQL independently checks owner, environment and route state. Bind the Stripe session before returning its ephemeral client secret; reject changes and conflicting identifiers. Recheck destination eligibility before binding.
- Send the locked address and asset/network allowlist to the Stripe Crypto Onramp API using a test/restricted key only and an intent-scoped idempotency key. Do not retry an unresolved reservation after 23 hours; reconcile instead.
- Validate the returned sandbox session, initialized status, destination pair, locked wallet and session-scoped secret. Never log secrets or attach the secret to durable records. No balance posting follows session creation, payment confirmation or a browser redirect.
- Terms and privacy 0.4 contain the reported equal co-ownership and onramp terms, not effective agreements. See the [business ownership record](../operations/BUSINESS_OWNERSHIP.md). Confirm the actual contracting entity and legal registration, provider/custody eligibility, customer geography, consumer disclosure, actual consent capture and privacy review before exposure.

Before Dev integration: independent review, migration approval/application, Stripe sandbox access, actual API contract test, consent and owner-bound HTTP route, browser session, redacted verified webhook evidence and delivery reconciliation, duplicate/late events, protected preview acceptance and explicit separate activation. Live activation requires separate legal and operational approval. Existing funding and ledger authority remains unchanged.
