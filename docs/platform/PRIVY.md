# Privy production convergence

## Authority

Supabase Auth authenticates the customer. Neptlium resolves the immutable principal and governs eligibility, organization authority, risk and financial operations. Privy provides customer-controlled wallet infrastructure. Alchemy supplies chain evidence; Stripe supplies payment evidence. PostgreSQL remains canonical for Neptlium financial records.

## Current candidate

PR #361 combines #300, #302, #304 and #355 (including #351). The source adapters are development-scoped and unmounted. The Personal binding SQL is a rehearsal. Do not treat these as deployed production capability. PR #326 remains historical architecture evidence; reconcile its other documentation changes separately.

## Production activation sequence

1. Verify production Privy app identity, custom-auth issuer/JWKS, server-only credential scope and actual wallet/quorum/policy responses. Do not expose secrets or customer records.
2. Reconcile the durable binding contract across ownership challenge, wallet observation and quorum validation. Enforce principal/app/environment uniqueness, revocation and replay prevention.
3. Verify customer-only owner quorum and actual policy content. Do not silently introduce server co-ownership or additional signers.
4. Complete server-derived principal and binding lookup, authenticated provisioning, recovery and signing journeys with eligibility and transaction-specific authorization.
5. Verify production migration parity, independent acceptance and coordinated rollout of Treasury authority. Rehearsal SQL is not a hosted migration.
6. Activate each independently ready capability after deployed runtime verification; reconcile provider evidence through the canonical ledger. Preserve uncertain outcomes and never retry ambiguous financial writes blindly.

## Evidence

The previous #361 head 5bd3cd44d93094117548b4d636ae5c7cc69b34c1 reported 19 successful checks and two skipped. These checks do not transfer to subsequent commits. No independent approval was returned by the PR reviews endpoint at inspection. Live Privy production access, durable provider-write journal, webhook delivery and production financial execution remain unverified.
