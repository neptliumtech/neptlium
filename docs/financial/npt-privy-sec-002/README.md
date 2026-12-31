# NPT-PRIVY-SEC-002 — Personal wallet authority candidate

**Status:** implemented review candidate, unmounted, development only. Base:
`neptliumtech/neptlium@849f9350be2f209625bc319d0e4862d90eff8ea3`.
Do not copy into tracked migrations, deploy a runtime route, expose as MCP, or
enable any financial operation without separately approved engineering gates.

## Scope and trust boundaries

Supabase Auth remains identity/session authority; the validated principal and
AAL2 must originate from the existing authenticated API boundary. PostgreSQL
remains the financial authority. New data is ownership evidence only, in an
unexposed private schema. No modification of existing wallet/treasury/ledger,
deposit routes, balance, or posting machinery. Personal (development, Base
Sepolia challenge context) is the ONLY allowed domain. Business, Portfolio,
Investments and Business Treasury are not enabled. An Ethereum address alone
does not prove network or asset eligibility.

```
authenticated API -> trusted approval storage -> fixed read-only Privy GETs
                   -> server-issued ownership challenge
customer proof -> verify recovered address + fresh provider evidence
               -> SERIALIZABLE private PostgreSQL transaction
               -> binding + lifecycle event (no financial execution)
```

- Approval is a trusted, independently reviewed, expiring record; it contains
  app/subject/principal/wallet/quorum/address, chain context and exact policy
  digests. No customer can submit these values. This work does NOT implement
  approval administration, provisioning, token handling, or production IAM.
- `policy-assurance.mjs` fetches only assigned user, wallet, quorum and policy
  resources, requires an exact custom-auth subject, customer-only 1-of-1
  quorum, and compares full policy documents to reviewed SHA256 digests.
  Unknown/non-inline rule shapes are rejected. User PII is discarded; only
  the identity tuple enters the evidence digest. Inputs and provider errors
  are not logged. Response size, operation duration, and approval age bounded.
  Re-reading owner/identity controls detects observed drift; there is no
  provider-wide atomic snapshot or promise of post-read immutability.
- `ownership.mjs` defines one-purpose, context-bound EIP-191 challenges,
  verifies signature recovery using the supplied trusted viem function, and
  checks fresh matching contextual evidence before committing. It supplies a
  fixed parameterized SQL adapter for a direct PostgreSQL client.
- `personal-authority.sql` creates private RLS-enabled challenge, binding and
  event tables. Browser roles have no schema/table/function permission.
  SECURITY INVOKER functions recheck the current active Supabase mapping,
  use database-time expiry, require SERIALIZABLE consumption, lock each
  challenge, reject duplicates permanently and append lifecycle evidence.
  A conflict consumes the challenge. Revocation invalidates inspection.
  No raw signature is stored.
- The candidate uses the existing trusted `service_role` for rehearsal.
  This role is already privileged, has scoped direct table grants in the
  candidate, and is NOT a least-privilege security perimeter against a
  compromised backend. Before enabling a runtime route, design and test a
  dedicated database execution identity with minimal privileges, including
  identity lookups and enforced function-only writes. Never place service
  credentials in browser/MCP or extend browser RLS grants.
- SQL proves the authenticated context was stored and atomically consumed;
  cryptographic proof, identity link, policy review and fresh observation
  are trusted server attestations, not independently validated by PostgreSQL.
  Historical inspection does not certify current policy or financial rights.

## API mapping (official documentation reviewed 2026-12-31)

| Resource | Method | Purpose |
|---|---|---|
| [User](https://docs.privy.io/api-reference/users/get) | GET /v1/users/{user_id} | Exact custom-auth subject, guest rejection |
| [Wallet](https://docs.privy.io/api-reference/wallets/get) | GET /v1/wallets/{wallet_id} | Wallet and ownership controls |
| [Quorum](https://docs.privy.io/api-reference/key-quorums/get) | GET /v1/key_quorums/{key_quorum_id} | Customer-only quorum |
| [Policy](https://docs.privy.io/api-reference/policies/get) | GET /v1/policies/{policy_id} | Exact reviewed content fingerprint |

API authentication follows [Privy REST setup](https://docs.privy.io/basics/rest-api/setup).
The credential must be independently verified as read-only and scoped to the
development app. No live provider request or privileged credential was used.
Hash equality is not a policy safety proof; policy methods, semantic conditions,
external mutable references, owner controls and allowed chains need independent
review. Unsupported/dynamic policy types fail closed. Never auto-approve new
hashes when a live policy changes.

## Verification

Run dependency-free fixture tests:
```sh
node --test docs/financial/npt-privy-sec-002/policy-assurance.test.mjs
```
20/20 passed in Node 24.24.0. The signature-recovery callback in this suite
is mocked; a real ephemeral EIP-191 test using the repository's existing viem
dependency is included in `apps/api/test/privy-personal-authority-candidate.test.mjs`.
Run it using the existing API CI with the frozen lockfile; it was not runnable
locally because viem was not installed in the isolated session.

Database verification: actual **Neptlium Dev** PostgreSQL, one
SERIALIZABLE transaction containing the candidate and synthetic verification
script, followed by ROLLBACK. All assertions completed without SQL error:
ACL, rejected domain/environment/chain, foreign or stale issuance,
cross-principal rejection, context mismatch, one successful binding, replay,
duplicate wallet and conflict consumption, inspection, revocation, audit,
expiry and inactive identity. Independent follow-up query confirmed schema
and synthetic identities absent. No production or persistent database change.
This was sequential transactional verification, not a true concurrent DB
session test or full migration replay. Multi-session contention, serialization
failure handling, runtime pg driver and complete schema rehearsal remain gates.

Disposable replay only:
```sh
# AFTER confirming psql is connected to a disposable local database
# with the tracked identity migrations loaded:
{ printf 'BEGIN ISOLATION LEVEL SERIALIZABLE;\n';
  cat docs/financial/npt-privy-sec-002/personal-authority.sql \
      docs/financial/npt-privy-sec-002/personal-authority.test.sql;
  printf '\nROLLBACK;\n'; } | psql -X -v ON_ERROR_STOP=1
```

## Threats and release gates

| Threat | Candidate control | Further release gate |
|---|---|---|
| Cross-user wallet binding | Active subject/principal, scoped context, identity link | Live auth/JWT/MFA and identity revocation rehearsal |
| Replayed proof / duplicate assignment | Expiry, challenge lock, unique address/provider reference | Real parallel commits, serialization retry/reconciliation |
| Quorum or policy drift | Full approved hash, user-only quorum, re-read | Dashboard/app inspection, provider real schema and policy review |
| Compromised server | Fixed calls, no signing or mutation endpoints | Dedicated DB identity, reviewed approval workflow, secret isolation |
| Unauthorized business/treasury access | Personal/development only | Separate organization-role and quorum design |
| Privileged DB bypass | Private RLS, browser denial, invoker functions | Function-only least privilege and database security advisor review |

No live Privy connection, customer integration, webhook, funding, signing,
transaction, or MCP tool registration. Do not introduce a new SDK until the
existing REST surface and operational justification have been reviewed.
Candidate rollback is removal of the unmerged branch; no schema exists outside
the rolled-back rehearsal. If subsequently installed in an approved staging
migration, disable callers and revoke grants immediately during an incident;
preserve audit and binding history rather than silently removing it. Do not
delete real ownership evidence as a routine rollback.

## Deployment gate

Do not merge as a tracked migration yet. Before any staging install: verify
the actual development app and read-only credentials, configure independent
approval storage and scoped DB role, verify the existing Supabase session
(AAL2 and recent-auth policy), run concurrent and full-schema tests, review
security advisors, and obtain separate approval to mount a read-only
inspection boundary. Financial activation remains excluded.
