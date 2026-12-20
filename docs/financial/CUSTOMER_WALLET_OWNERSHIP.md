# NPT-WALLET-001A — customer-owned embedded wallet foundation

Status: source candidate only. No wallet provider, HTTP route, database mutation,
funding authorization, balance posting or live activity is enabled by this change.

## Decision
The authenticated Wealth customer obtains an individual embedded wallet through a
customer-controlled signer, not a shared Neptlium treasury wallet. Supabase Auth
remains the sole authentication authority. The API resolves an active immutable
identity principal. A future server adapter must independently resolve the same
Supabase subject at the signer, attest a customer-controlled non-delegated,
non-imported wallet, and return the provider wallet identifier and address.
Neither browser-provided wallet metadata nor a payment event is ownership evidence.

The first supported proof is EIP-191 EOA signing on Base Sepolia (chain 84532).
Smart accounts, imported wallets, delegated signing, custodial wallets and
mainnet are excluded pending separate review. No private keys, recovery phrases,
payment details or provider access tokens enter Neptlium's storage.

## Implementation boundary
The source module provides a provider contract, typed atomic storage contract,
server-generated five-minute challenge, signature recovery, subject/address/
environment binding, fresh provider lookup and final commit result handling.
A local test double is not a durable storage adapter. This source-only candidate
also recovers the [unmounted TEST store and Privy evidence bridge](CUSTOMER_WALLET_TEST_STORAGE.md);
neither implements provider signing authority or a verified hosted binding.

## Required successor milestones
1. Confirm supported signer, pricing, privacy, recovery and export requirements.
   Verify provider-specific integration against current official documentation.
   Do not enable an obsolete Alchemy signer. Keep Alchemy as chain evidence
   infrastructure; wallet signing is a separate capability.
2. Review a forward Dev-only migration for principal-bound unique wallet records
   and durable challenges. Enforce unique (environment, chain, address) and
   provider wallet identities, immutable binding and atomic one-time consumption,
   current identity status and subject, database-time expiry and conflict denial.
   Grant no browser write access. Verify RLS and unauthorized service paths.
3. Implement the actual provider adapter with server-side authenticated lookup
   and customer-controlled wallet provisioning with explicit informed consent.
   Bind the client to the existing Supabase session. Do not add signing authority
   for the platform. Review provider recovery and revocation procedures.
4. Mount the authenticated API, rate limits, audit and client experience in Wealth.
   Exercise cross-user, restart, concurrent replay, expired and inactive identity
   cases against the real isolated Dev database and signer sandbox.
5. Integrate Stripe Onramp separately with verified server-side destination records,
   confirmed provider-supported asset/network pairs, signed Stripe webhooks and
   independently reconciled chain receipt evidence. Sandbox transactions may be
   simulated, never treated as actual on-chain settlements. Never credit balances
   from a frontend state or a wallet binding.
6. Independent approval, exact candidate evidence, controlled Dev migration,
   protected Preview and end-to-end sandbox evidence precede any separate
   production authorization.

No provider, migration, application deployment, or production operation is
authorized by a successful source test or by this document.
