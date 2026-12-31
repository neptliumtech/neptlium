# Privy production convergence

## Authority

Supabase Auth authenticates the customer. Neptlium resolves the immutable principal and governs eligibility, organization authority, risk and financial operations. Privy provides customer-controlled wallet infrastructure. Alchemy supplies chain evidence; Stripe supplies payment evidence. PostgreSQL remains canonical for Neptlium financial records.

## Current candidate

PR #361 combines #300, #302, #304 and #355 (including #351). The provider read adapters are development-scoped and unmounted. The Personal binding SQL is a rehearsal. Do not treat these as deployed production capability. PR #326 remains historical architecture evidence; reconcile its other documentation changes separately.

### Authenticated evidence reads

The unmounted development adapter `observePrivyDevelopmentPolicyEvidence` resolves the Supabase subject through the Privy custom-auth lookup. It reads the [wallet](https://docs.privy.io/api-reference/wallets/get.md), [key quorum](https://docs.privy.io/api-reference/key-quorums/get.md) and each [policy](https://docs.privy.io/api-reference/policies/get.md) under one server credential. Only identifiers from the trusted binding select endpoints. It checks customer-only ownership and compares complete responses against independently approved server snapshots. Missing evidence or policy drift blocks verification.

These sequential reads cannot establish an atomic snapshot, durable ownership, app mode or transaction approval. Keep production credentials out of this adapter. Policy changes require independent review before replacing pinned snapshots.

### Production identity preflight

The unmounted `createPrivyProductionPreflight` accepts trusted server configuration and a repository for active Personal bindings. Only the bearer token comes from the customer. It pins production Supabase, uses the existing Auth verifier and active principal resolver, requires a nonanonymous AAL2 session and checks issuer, audience and subject. It compares the independently approved [Supabase JWKS configuration](https://docs.privy.io/recipes/authentication/using-supabase-for-custom-auth.md) and policy identifiers with the expected production scope. No credentials or wallet identifiers are returned.

The server adapter `productionPrivyBindingCheck` reads a single current Personal binding from the service-only RPC in the [disposable SQL candidate](../financial/privy-personal-review.sql). It joins active Supabase subject, principal, portfolio, wallet and address records. A distinct production record must pin the verified owner, subject, Base address, application, quorum and policy identifiers. Testnet evidence cannot qualify. No applied migration was modified. A deployment still needs reviewed dashboard evidence, approved provisioning and revocation paths, and an independently reviewed forward migration. Keep this entry point unmounted until those dependencies and independent acceptance are complete. The default binding lookup leaves providerEvidenceVerified false. With the optional server-only reader, the adapter retrieves the custom-auth user, wallet, quorum and actual policies, checks them against approved snapshots, then repeats the binding lookup and session expiry check. No result grants signing rights, funding authority or a balance. Remove the caller to roll back without changing stored evidence.

## Production activation sequence

1. Verify production Privy app identity, custom-auth issuer/JWKS, server-only credential scope and actual wallet/quorum/policy responses. Do not expose secrets or customer records.
2. Reconcile the durable binding contract across ownership challenge, wallet observation and quorum validation. Enforce principal/app/environment uniqueness, revocation and replay prevention.
3. Verify customer-only owner quorum and actual policy content. Do not silently introduce server co-ownership or additional signers.
4. Complete server-derived principal and binding lookup, authenticated provisioning, recovery and signing journeys with eligibility and transaction-specific authorization.
5. Verify production migration parity, independent acceptance and coordinated rollout of Treasury authority. Rehearsal SQL is not a hosted migration.
6. Activate each independently ready capability after deployed runtime verification; reconcile provider evidence through the canonical ledger. Preserve uncertain outcomes and never retry ambiguous financial writes blindly.

## Evidence

The previous #361 head 5bd3cd44d93094117548b4d636ae5c7cc69b34c1 reported 19 successful checks and two skipped. These checks do not transfer to subsequent commits. No independent approval was returned by the PR reviews endpoint at inspection. Live Privy production access, durable provider-write journal, webhook delivery and production financial execution remain unverified.

## Policy evidence comparison

The shared policy comparison in `apps/api/src/privy-customer-quorum-evidence.ts` repeats the customer-only quorum check and compares each complete [Privy policy response](https://docs.privy.io/api-reference/policies/get) against an independently approved server snapshot. A changed field, missing policy or empty ALLOW condition list blocks verification. Snapshot equality does not assess policy safety. Never source the approval baseline from the request or the observation under review. Production requires authenticated reads for the same application, governed snapshot storage and freshness checks. This helper does not provision, sign or authorize funds.

### Policy approval lifetime

The production reader takes credentials separately from the approved application's policyReview. An independent reviewer must bind snapshots to the production app and provide review and expiration times. Missing, expired, future or revoked approval blocks provider evidence. Refresh trusted server configuration on early revocation. The adapter checks the configured approval during reads and again after the final binding lookup. It does not subscribe to revocation updates or authorize signing.
