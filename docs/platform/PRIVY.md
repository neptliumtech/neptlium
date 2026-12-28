# Privy — customer-controlled embedded wallet architecture

## Status

**Selected target; not implemented on main.** The repository has three unmerged candidate pull requests:

- [#300 — customer-owned embedded wallet ownership foundation](https://github.com/neptliumtech/neptlium/pull/300)
- [#302 — read-only Dev customer wallet evidence boundary](https://github.com/neptliumtech/neptlium/pull/302)
- [#304 — customer-only quorum evidence validation](https://github.com/neptliumtech/neptlium/pull/304)

All three candidates are based on an older main revision, and #302 and #304 both modify the provider authority document. They require a fresh combined candidate on current main, conflict reconciliation, complete exact-head checks, and independent acceptance. Their existence is not implementation or release evidence.

The current main branch has no Privy source references, runtime configuration, SDK dependency, mounted API route, or durable Privy wallet-binding schema. The current main revision inspected for this reconciliation is da9368e68f5ccb5eefe2747b8c036fc345b56165.

## Architecture decision — customer ownership, Neptlium financial governance

**Adopted direction:** the customer is the owner of the customer-controlled wallet; Privy supplies embedded-wallet infrastructure and provider evidence; Supabase Auth remains the sole Neptlium customer/operator identity and session authority; Neptlium independently governs access to its financial products and canonical financial records.

This is a separation of authority, not a shared-ownership arrangement:

- **Customer wallet ownership:** the wallet's owner quorum must establish the customer's control under an explicitly approved customer-wallet policy. For the initial customer-controlled wallet product, Neptlium should reject unapproved authorization keys, server co-owners, nested/automated authorization, or other ownership arrangements that weaken the customer's exclusive ownership. Any exception requires an explicit product-security decision and documented policy; it must not be silently accepted because Privy supports it.
- **Neptlium financial governance:** Neptlium separately evaluates authenticated principal, organization/role, product eligibility, risk/compliance policy, transaction limits, operation state, and approval requirements before allowing a financial operation. Neptlium's server-side approval is not wallet ownership and must not be represented as an owner-quorum member.
- **Transaction execution:** wallet ownership evidence alone never authorizes a transaction. A future operation must pass Neptlium's authorization and risk controls and then satisfy the wallet's applicable signing/approval requirements. Customer signing remains distinct from Neptlium's decision to permit the operation.
- **Canonical financial state:** only Neptlium's governed ledger and reconciliation workflows establish canonical balances, settlement, and financial history. Privy wallet observations remain noncanonical and non-authorizing.

This model is the architecture acceptance standard for reconciling #300, #302, and #304. In particular, #304's customer-only 1-of-1 quorum is suitable as the initial customer-wallet policy only after its exact semantics are verified against authenticated Privy Dev evidence. Keep the policy explicit and versioned; do not generalize it into a claim that all Privy wallets must use 1-of-1 ownership. The architecture may support other wallet classes in the future, but those require separately named products and security policies rather than weakening the customer-wallet default.

## Candidate source audit — 2026-12-28

The three candidate PRs were inspected at their exact current heads. All three remain open and unmerged, each is based on older main `eec52a40d6918759ad269eb3d10593faab9eea37`, and each diverges from the audited main revision `da9368e68f5ccb5eefe2747b8c036fc345b56165` (12 commits behind, one candidate commit ahead). Do not merge them independently or assume their checks transfer to a combined/current-main candidate.

| PR | Exact head | Scope | Evidence observed | Remaining acceptance |
|---|---|---|---|---|
| [#300](https://github.com/neptliumtech/neptlium/pull/300) | `980e7092380cae81f5151ced7f56595be0c93e55` | Provider-independent EOA ownership challenge and storage interface | Six hosted CI workflows succeeded; Blacksmith exercised signing/replay/rejection behavior with a fixture provider. | No actual Privy adapter, durable store, database migration, mounted route, provider-authenticated response, or independent exact-head acceptance. |
| [#302](https://github.com/neptliumtech/neptlium/pull/302) | `1d1ac6c0f5bf1c62308f8735302a3417e4aecf8e` | Read-only Privy custom-auth user lookup and wallet observation | Six hosted CI workflows succeeded; Blacksmith exercised a local fake Privy server, including sanitized provider failures. A 2026-12-17 operator note records that the two proposed variables existed on the named API Preview environment; values were not read and no credential validation or provider request was performed. | No authenticated real Privy Dev response, no durable server-owned binding, no route/config wiring in main, and no independent exact-head acceptance. Confirm that the read-only credential is authorized for the semantic-read custom-auth lookup endpoint even though the HTTP method is POST. |
| [#304](https://github.com/neptliumtech/neptlium/pull/304) | `ba216178869b20a2018acc01342c2f7f0a9033cf` | Pure customer-only 1-of-1 owner-quorum evidence validator | Six hosted CI workflows succeeded; Blacksmith exercised synthetic wallet/quorum objects and malformed/cross-environment cases; Codex review completed. | Trusted NEA run #73 was BLOCKED on evidence limitations. No real provider-authenticated response, no call from #302, no durable binding, no policy-content verification, and no independent exact-head acceptance. |

### Source-level conclusions

- #300 is an interface and domain foundation, not a Privy integration. Its provider attestation is an abstract contract; its only test store is in-memory. The source explicitly says a durable adapter must be implemented before HTTP mounting.
- #302 is a standalone read-only observation function. It calls the custom-auth user lookup and wallet GET, but accepts a pre-existing `PrivyWalletBinding` object from its caller. No storage implementation or trusted route caller is supplied, and it does not fetch or validate the owner quorum.
- #304 is a pure validator with no provider I/O or persistence. It is not imported by #302 and is not wired to a route. Its positive tests use synthetic objects, not Privy responses.
- #304's strict 1-of-1 user-only quorum is a deliberate product security policy, not a universal Privy requirement. Privy supports user, authorization-key and nested key-quorum membership, including combined user/server approval models; Neptlium must explicitly decide and document whether it intentionally excludes those models for this customer-wallet product. See the official [key quorum model](https://docs.privy.io/controls/authorization-keys/keys/create/key-quorum) and [owners and signers](https://docs.privy.io/controls/authorization-keys/owners/types).
- #302 and #304 use different binding contracts and currently have no shared durable source of truth. The combination must be designed around one immutable principal/app/user/wallet/owner-quorum binding, not a caller-supplied object or a synthetic `state: verified` flag.
- The successful hosted CI and Blacksmith proof runs establish only the tested source behavior on each old-base candidate. They do not establish Privy credentials, Privy response semantics, customer ownership, durable database integrity, route provenance, or financial authority.

### Correct integration order

1. Rebase/reconcile the three source candidates together on current main in a fresh isolated branch. Preserve the provider-independent ownership contract, then add a durable forward-only Dev binding/challenge store and enforce same-principal uniqueness, lifecycle/revocation, RLS and atomic one-time consumption.
2. Verify the actual Preview variable scope without reading values; separately obtain a sanitized, provider-authenticated Privy development response with provenance for custom-auth user lookup, wallet GET and key-quorum GET. Do not paste secrets, JWTs, raw customer PII, or recovery material into evidence.
3. Verify endpoint-level read-only-secret authorization, exact response schemas, required versus optional fields, quorum member semantics, policy content, wallet lifecycle and app/environment binding against the live official contract and real Dev response.
4. Wire one server-owned caller that derives the principal from the authenticated Supabase session, reads the durable binding, invokes the read-only adapter, and passes the fetched wallet/quorum objects to the validator. Do not mount any route before the binding and caller are independently reviewed.
5. Run the combined candidate's full exact-head hosted CI, Blacksmith behavioral proof, and fresh trusted-main NEA review with complete bound evidence. Resolve each BLOCKED item; never inherit old-head checks or treat PR #303's separate NEA tooling review as acceptance of these wallet PRs.
6. Keep wallet provisioning, signing, funding, Stripe Onramp, Alchemy chain observation, ledger posting, migrations on hosted environments, and Production activation separately gated and explicitly authorized.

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
