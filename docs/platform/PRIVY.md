# Privy — customer-controlled embedded wallet architecture

## Status

**Selected target; not implemented on main.** The repository has three unmerged candidate pull requests:

- [#300 — customer-owned embedded wallet ownership foundation](https://github.com/neptliumtech/neptlium/pull/300)
- [#302 — read-only Dev customer wallet evidence boundary](https://github.com/neptliumtech/neptlium/pull/302)
- [#304 — customer-only quorum evidence validation](https://github.com/neptliumtech/neptlium/pull/304)

All three candidates are based on an older main revision, and #302 and #304 both modify the provider authority document. They require a fresh combined candidate on current main, conflict reconciliation, complete exact-head checks, and independent acceptance. Their existence is not implementation or release evidence.

The current main branch has no Privy source references, runtime configuration, SDK dependency, mounted API route, or durable Privy wallet-binding schema. The current main revision inspected for this reconciliation is da9368e68f5ccb5eefe2747b8c036fc345b56165.

## Provider role

Privy is selected for customer-controlled embedded wallet ownership and wallet evidence. It is a wallet infrastructure provider only.

Privy does not replace or supplement:

- Supabase Auth as the sole customer/operator login and browser-session authority;
- Neptlium's immutable principal and identity mapping;
- Neptlium-owned organization, role, policy, eligibility, and operation authorization;
- Neptlium's canonical ledger, settlement, or reconciliation authority.

Do not use a Privy DID, email, wallet address, or Privy JWT as an alternate Neptlium login identity. Do not add Privy as a provider in the Supabase subject-to-principal identity mapping. First authenticate with Supabase Auth, then resolve the active Neptlium principal; only then may a separate server-owned wallet binding associate that principal with Privy evidence.

## Intended ownership model

A future customer wallet binding must be server-owned and scoped to the exact Neptlium environment and Privy app. At minimum it must preserve and validate:

- immutable Neptlium principal ID and verified Supabase Auth subject;
- Privy app ID and Privy user DID;
- Privy wallet ID and normalized wallet address;
- chain type and chain ID/network;
- current owner-quorum ID and the policy identifiers/content required by the reviewed wallet model;
- explicit binding state, provenance, creation time, revocation/lifecycle state, and audit references.

The same-principal relationship must be enforced durably. Wallet identity, address, app, environment, and owner quorum must not be accepted from caller-controlled request fields. Enforce uniqueness and cross-principal denial. Wallet replacement, revocation, app changes, and provider ambiguity require explicit lifecycle handling.

## Ownership proof and quorum

The candidate #300 defines a provider-independent TEST ownership challenge using a server-generated, short-lived nonce and EIP-191 EOA signature recovery on Base Sepolia (chain ID 84532). Its store is an interface only; its test store is in-memory. It is not a durable binding implementation or a real Privy adapter.

Candidate #302 reads an already verified development binding and performs read-only Privy user and wallet lookups. Its tests use a local fake provider server; actual Privy development responses were not verified. It is unmounted and does not create wallets, sign, mint sessions, or activate routes.

Candidate #304 validates customer-only owner-quorum evidence without provider I/O or durable binding reads. Its tests use synthetic provider objects. A matching quorum ID or expected policy identifier set is not proof that the current provider quorum and policy are customer-controlled.

Before any financial use, independently verify the actual provider response contract and authenticated development responses. Require the reviewed customer-only owner quorum, expected signer and policy semantics, no unapproved external keys or signers, no nested or automated authorization, and explicit treatment of custodial, delegated, imported, derived, archived, and exported wallet states. Missing or ambiguous ownership evidence must fail closed.

## Environment and credentials

Keep these environment dimensions distinct:

- Neptlium deployment target: local, Preview, or Production;
- Privy app mode: development or production;
- blockchain environment: testnet or mainnet.

A Privy development app is not equivalent to a blockchain testnet. A Vercel Preview deployment is not proof of provider TEST authority. Production deployment does not authorize Privy production access or mainnet operations.

The current API config and environment example do not consume Privy settings. Candidate #302 proposed PRIVY_APP_ID and PRIVY_READ_ONLY_APP_SECRET for a restricted development-only read path; these names are not current main configuration. Do not add them to shared templates or production scopes until a reviewed implementation consumes them and the actual development app, custom-auth configuration, issuer/JWKS, credential scope, and Preview-to-Dev binding are independently verified. Never place app secrets, signing keys, wallet secrets, or recovery material in browser code, source, tests, logs, or review artifacts.

## Financial authority boundary

Privy wallet evidence is not:

- a deposit route or proof of a supported asset/network pair;
- proof of custody, customer eligibility, or a right to transact;
- a payment confirmation, blockchain settlement, or canonical balance;
- permission to provision, sign, transfer, withdraw, or execute;
- authority to post or reverse ledger entries.

Any future wallet observation must return normalized, noncanonical, non-authorizing evidence. Funding requires a separately authorized funding intent, an eligible and verified route, provider-specific signed evidence, independent chain/receipt/finality verification, and an atomic Neptlium ledger/reconciliation workflow. Stripe Onramp and Alchemy chain observation remain separate provider boundaries and acceptance gates.

## Integration sequence

1. Rebase and inspect #300, #302, and #304 against the current main. Combine complementary source without duplicating provider contracts; reconcile both candidate edits to the provider registry.
2. Resolve the #304 independent-review BLOCKED state and obtain a fresh exact-head independent review of the combined candidate. Do not treat source tests, local fake-provider tests, or a successful CI run as provider acceptance.
3. Verify the actual Privy development app, custom-auth access, issuer/JWKS, read-only credential scope, wallet GET and key-quorum response shapes with sanitized, provider-authenticated evidence. Do not infer missing fields or relax fail-closed checks from synthetic examples.
4. Review a forward-only Dev migration for immutable principal/app/user/wallet/quorum binding, unique ownership, durable one-time challenge consumption, lifecycle/revocation, RLS, and restricted server writes. No schema or hosted migration is authorized by the current candidates.
5. Implement the reviewed server-side provider adapter and authenticated API boundary; keep browser code on the existing Supabase session. Add rate limits, audit, cross-user/tenant, replay, concurrency, revocation, restart, wrong-environment, and ambiguous-timeout tests.
6. Integrate any Stripe sandbox session and Alchemy delivery/finality work only after wallet ownership and destination binding are independently accepted. Keep canonical ledger writes and all LIVE operations disabled until separately authorized.

## Official provider references

Use the current official provider documentation when implementing the candidate. These references do not certify Neptlium's app configuration or response compatibility:

- [Privy custom authentication setup](https://docs.privy.io/authentication/user-authentication/jwt-based-auth/setup)
- [Privy read-only app secrets](https://docs.privy.io/basics/get-started/dashboard/app-secrets)
- [Privy user lookup by custom auth](https://docs.privy.io/api-reference/users/get-by-custom-auth)
- [Privy wallet retrieval](https://docs.privy.io/api-reference/wallets/get)
- [Privy key-quorum retrieval](https://docs.privy.io/api-reference/key-quorums/get)
- [Stripe Crypto Onramp session creation](https://docs.stripe.com/api/crypto/onramp_sessions/create)

## Related authority

- [Identity and Access](IDENTITY.md)
- [Provider Architecture](PROVIDERS.md)
- [Capability Registry](CAPABILITIES.md)
- [Environment Contract](../engineering/ENVIRONMENT.md)
- [Capital Account](../financial/CAPITAL_ACCOUNT.md)
- [Funding](../financial/FUNDING.md)
