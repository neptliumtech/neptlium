# NPT-FIN-PROD-001 — independent review and protected Preview release gates

Status: **proposed governance documentation only**. No permissions, branch rules, deployment configuration, CODEOWNERS assignments, or secrets are modified by this file.

## Verified baseline (2026-12-22)

- Main at `a8976fa78ec4a520cb86bcaeb9e61bc4e713ac4b`.
- PR #306 wallet candidate at `7bc0114e090c121e90998cc5f0014ac3320e1d3f`.
- Six exact-head standard workflows passed, including disposable PostgreSQL. Artemy independent acceptance had `startup_failure` and zero jobs; that is **not** a security approval.
- Active `main-governance` ruleset #25505655 requires one review, dismisses stale approvals and requires last-push approval, but `require_code_owner_review=false`. No CODEOWNERS file exists at `.github/CODEOWNERS`, `docs/CODEOWNERS`, or repository-root `CODEOWNERS` on inspected main.
- Existing Vercel `neptlium-api` project has unscoped Preview `PRIVY_READ_ONLY_APP_SECRET` and `SUPABASE_URL` environment entries; branch `feat/npt-wallet-001b-test-storage` has no dedicated environment entries. No secret values were inspected. The wallet candidate is not isolated from shared Preview configuration.
- A separate Vercel project creation attempt returned HTTP 403. Do not treat an SSO-protected URL as runtime credential isolation.

## Required owner decision (no invented identity)

An organization administrator must identify a real, eligible GitHub security/financial infrastructure owner or team, confirm their access, and approve the ownership map. Do **not** add placeholder CODEOWNERS entries or designate the PR author as independent approver.

Proposed ownership scopes for later review: `/.github/`, `/apps/api/src/*wallet*`, `/apps/api/src/*privy*`, `/supabase/migrations/`, `/supabase/dev-migrations/`, `/supabase/test/`, `/docs/financial/`. These are discussion scopes, **not** a CODEOWNERS file.

## Acceptance workflow remediation

Investigate `Artemy PR acceptance evidence` `startup_failure` at the GitHub Actions platform/runner level first. The trusted-main workflow uses `pull_request_target`, read-only metadata permissions and `ubuntu-24.04`; zero jobs were returned for the failing run. Do not replace it with privileged execution of PR code, weaken its approval predicates, or claim a passing status based on an advisory comment. Check runner provisioning, organization Actions policy, workflow event restrictions and billing/quotas through authorized administrators.

After restoration, independently verify the **exact PR head** with an eligible human approval, and confirm required review rules and CODEOWNERS are enforced. Record the reviewer identity and review SHA.

## Preview acceptance gate

1. Use a separate SSO-protected wallet Preview project or a demonstrably isolated custom environment; explicitly verify it inherits **no** production or shared provider credentials.
2. Allow only approved Dev-scoped identity/provider keys. Never decrypt, print or upload secrets to PR logs.
3. Verify Privy Dev app ID, external-auth issuer/JWKS, customer-controlled signing/quorum and revocation semantics against provider evidence.
4. Keep wallet creation, signing, transfers, deposits, ledger crediting, onramp and real-money operations disabled.
5. Require exact-head CI, disposable PostgreSQL, independent review and a documented deployment rollback before the first secret-bearing Preview.
6. Hosted Dev schema changes require their **own explicit authorization** and post-apply verification; production promotion and merge require separate gates.

## Stop conditions

Any missing independent review, inherited live credential, unexpected production alias, failed exact-head check, unverified provider contract or missing Dev migration authorization blocks the relevant action. Never self-approve.

## Event-specific acceptance evidence (verified 2026-12-22)

- Run `50949309336` for governance PR #319, event `pull_request_target`, concluded `startup_failure` with **zero jobs**.
- Run `50945716670` for the same trusted-main Artemy workflow, event `workflow_run`, executed `artemy-pr-evidence-advisory` successfully and evaluated PR #306. The script's disposition was **BLOCKED**, not approved.
- The successful job log showed `ARTEMY_CODEX_LOGIN` and `ARTEMY_SENSITIVE_OWNERS` as empty environment values. No owner or Codex identity may be invented; authorized administrators must configure and independently verify these identities.
- Because `workflow_run` executes the same trusted-main policy successfully, do not claim that the Python acceptance script itself caused the `pull_request_target` startup failure. Investigate GitHub event-specific Actions permissions/policy and platform diagnostics without weakening `pull_request_target` safeguards.
- A successful advisory workflow run is **not** an approved human review, does not waive CODEOWNERS enforcement and does not authorize Preview secrets or a hosted migration.

## Proposed required-check policy (not applied)

Trusted-main `scripts/artemy/pr_acceptance.py` currently names these exact GitHub check contexts:

```text
retired-auth-contract
validate-stripe-ingress
validate-app
validate-canonical-balances
validate-admin
validate-web
validate-profile-authority
validate-legacy-browser-authority
validate-product-family
CodeQL (actions)
CodeQL (javascript-typescript)
CodeQL (python)
```

An administrator must verify each context's **actual exact name, app source and stable reporting on main** before adding it to the active `main-governance` ruleset (#25505655). The current `required_status_checks` list is empty. Adding an obsolete or nonexistent context can block all merges; never bulk-apply the proposed list without validation. Require current exact-head checks, enforce stale review dismissal, last-push approval and code-owner review without weakening existing protections. Separately verify `validate-customer-wallet-test-ownership` for wallet-related changes; it is not currently in Artemy's hardcoded CHECKS tuple.

### CODEOWNERS proposal — blocked until real owner identified

After an administrator verifies a genuine eligible team slug (e.g. a real existing security/finance engineering team), prepare `.github/CODEOWNERS` with the scoped paths below. Do not commit a placeholder `@team` or invent ownership:

```text
/.github/                    @<VERIFIED-ORG>/<VERIFIED-TEAM>
/apps/api/src/*wallet*       @<VERIFIED-ORG>/<VERIFIED-TEAM>
/apps/api/src/*privy*        @<VERIFIED-ORG>/<VERIFIED-TEAM>
/supabase/migrations/        @<VERIFIED-ORG>/<VERIFIED-TEAM>
/supabase/dev-migrations/    @<VERIFIED-ORG>/<VERIFIED-TEAM>
/supabase/test/              @<VERIFIED-ORG>/<VERIFIED-TEAM>
/docs/financial/            @<VERIFIED-ORG>/<VERIFIED-TEAM>
```

The snippet above is an **unapplied review template**, not valid ready-to-merge CODEOWNERS content. GitHub CODEOWNERS matching should be tested on actual PR file paths after the owner is selected. Enabling required CODEOWNERS reviews is a separate admin action and needs governance approval.

## Exact-head check context verification (2026-12-22)

GitHub Check Runs API for wallet candidate `7bc0114e090c121e90998cc5f0014ac3320e1d3f` reported all twelve Artemy `CHECKS` contexts as **success** with `app.slug=github-actions`. The additional `validate-customer-wallet-test-ownership` context also reported success. The unrelated `Proof` and `Supabase Preview` checks were skipped; do not make those mandatory without a separate provider/branch applicability review.

The governance draft at `5ea6f87d7a20a6b0047b716cca0b5c8405bf336d` was still running several checks at observation time, so it must be reassessed at its final exact head before review.

This confirms check names and trusted app attribution on **one wallet candidate**, not that each check always reports on every PR or main. Before enforcing, validate consistent reporting on representative routine, financial, and governance PRs; otherwise a permanently expected but absent check could deadlock merges. Enabling ruleset checks is a separate administrator permission change.

## Cross-PR required-check verification (2026-12-22)

Read-only GitHub Check Runs API comparison at exact PR heads:

| PR | Scope | Exact SHA | Artemy 12 contexts |
|---|---|---|---|
| #319 | Governance documentation | `ffaba27f6a1629cd9dd4a250290de32afe6d1627` | 12 present, success, GitHub Actions |
| #317 | Admin authentication | `f6338b06e4add6b78ce0a5d40d0f45f5606fbbab` | 12 present, success, GitHub Actions |
| #311 | Website | `76b1b82309827bbdfa4f2729008afa544d375e49` | 12 present, success, GitHub Actions |
| #306 | Customer wallet | `7bc0114e090c121e90998cc5f0014ac3320e1d3f` | 12 present, success, GitHub Actions |
| #304 | Privy quorum | `ba216178869b20a2018acc01342c2f7f0a9033cf` | 12 present, success, GitHub Actions |

This is **sample-based validation**, not proof that all future branches will always emit these contexts. Administrators must still review branch ruleset scope, required check app IDs, merge queue behavior, and whether governance changes should be staged. No ruleset mutation authorized or performed.
