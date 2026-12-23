# Neptlium Supabase backend

This directory owns tracked PostgreSQL migration history shared by `apps/app` and `apps/admin`. Treat migrations and containment records as append-only. Never edit applied history; add a reviewed follow-up and validate locally or in staging before a separately authorized process. The API uses this database for durable principal, ledger, provider inbox and financial workflow state. See [architecture](../docs/architecture/ARCHITECTURE.md) and [canonical balances](../docs/financial/CANONICAL_BALANCES.md).

```sh
pnpm exec supabase start
pnpm exec supabase db reset --local
pnpm exec supabase db lint --local --level warning
```

Browser access uses publishable credentials and RLS. Service-role credentials remain server-only. Provider verification, custody, ledger, reconciliation, and execution infrastructure are not represented as complete.

## Migration verification and recovery

Run resets only on the disposable local stack. Review schema order, RLS policies, grants, definer function search paths, concurrent operations and backfills. Run the PostgreSQL 17 fixtures listed in [CI](../docs/engineering/CI.md) and the affected tests under [test](test). Compare tracked history to the target migration ledger read-only before proposing any apply.

Before an authorized production migration, record backup availability, target scope, recovery ownership, and an isolated restore rehearsal. Restore into a separately approved non-production database with independent credentials and verify migration parity, RLS denial/allow cases, stable principal ownership, canonical balances and reconciliation. Document time to restore and data-loss window from actual evidence. A healthy provider project alone does not establish recoverability.

## Treasury destination authority

The admin API authenticates a Supabase session, resolves the active principal, requires AAL2 and checks the super administrator role before reading destinations or challenges. Only the API verifies wallet signatures. `stage_treasury_command` accepts server credentials and stores the exact command for 30 seconds. The API passes only its random ticket to `execute_treasury_command` with the original user JWT. PostgreSQL checks the active subject mapping, role, profile and AAL2 again. Ticket deletion, mutation and audit commit together. Expired tickets are unusable and the next staging call removes them.

| Admin action  | Internal function                                  | Authority and effect                                                                                                                                                        |
| ------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create        | `create_treasury_destination_candidate`            | Governed address and environment, inactive candidate only                                                                                                                   |
| Issue         | `issue_treasury_destination_challenge`             | Five-minute message binds principal, challenge, destination, address, network, environment, nonce and times                                                                 |
| Verify        | `consume_treasury_destination_challenge`           | Server checks EVM, Bitcoin or Solana signature including retries. SQL locks the destination and checks the signed message, expiry and attempt limit. Success stays inactive |
| Failed proof  | `record_treasury_destination_verification_failure` | Bound failure audit and attempt count, consumed at five failures                                                                                                            |
| Change status | `transition_treasury_destination`                  | Suspend or retire with route downgrade. Activation remains blocked                                                                                                          |

For migration `20261223043639`, coordinate the API and database release during a mutation pause. Allow outstanding challenges to expire and issue new ones. Preserve historical evidence and independently review prior verified records before any future activation. The new API cannot stage against the old schema. The old API loses mutation access on the new schema. Pause writes before either change. A historical issuance retry returns HTTP 409 with `treasury_challenge_reissue_required`. Wait for expiry, then use a fresh key. For a committed legacy verification retry, HTTP 409 with `treasury_legacy_verification_committed` retires replay. Retrieve the destination by ID, reconcile the original audit event and signature digest, and escalate discrepancies. Never use the legacy record as permission to activate. For recovery keep mutations paused and use a reviewed forward fix. Never restore direct mutation grants.

Run `node --test supabase/test/treasury-authority/run.mjs` with PGHOST pointing at a disposable local PostgreSQL 17 cluster and PGUSER set to postgres. The test creates and drops its own random database.

Treasury destinations are platform-owned. No customer or business membership authorizes these reads. The API limits list and detail results to the super administrator's runtime environment. The database uses the Supabase subject mapping in `20260913123000` and the AAL2 assertion in `20261202090000`. Credential handling uses the server key as apikey, a bearer only for legacy service keys, and the user's bearer for redemption. Redirects are rejected. No service key or ticket is returned to the browser.

For the HTTP upgrade rehearsal, build the API and run `node --test apps/api/test/treasury/upgrade.mjs` with PostgREST 12.2.12 on PATH, a private local PGHOST socket directory, PGUSER postgres and loopback port 38173 free. The fixture uses ephemeral test JWTs and a local signer. It exercises the API repository, PostgREST authorization, grants and PostgreSQL, with mocked Auth and admin role lookup. It does not certify the hosted gateway or deployed grants.

### Cutover gates for the release owner

1. Before a separately authorized migration, pause admin writes and block old direct RPC callers at the gateway. Confirm browser and API probes cannot mutate. Drain active database commands and wait out the five-minute challenge lifetime. If direct callers cannot be contained, defer the release.
2. Apply the reviewed migration only after approval. Check effective ACLs for all five internal functions, ticket storage, stage and execute, including inherited roles. Confirm old RPC calls fail for both browser roles, staging rejects user credentials and redemption rejects service-only credentials.
3. Deploy the matched API only after separate approval. Verify the approved environment and credential format through the actual gateway, reconcile outstanding historical receipts, and obtain owner acceptance before resuming writes. If any gate fails keep the pause in place. Never restore browser mutation grants.
