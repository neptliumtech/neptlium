# NPT-FIN-PROD-001 — Administrator change ticket (PROPOSED; DO NOT AUTO-APPLY)

Related PRs: governance #319 and wallet #306. This ticket is not authorization to change repository rules, access or production.

## Pre-change verification

1. Confirm current `main` SHA and active ruleset `main-governance` ID `25505655`; export current ruleset JSON to protected administrator records (do not commit secrets).
2. Identify a **real** GitHub team or human owner with write/review access and independent status relative to PR #306's author. Record exact verified login/team slug, team membership, and approver.
3. Confirm that all twelve contexts below are reported by the GitHub Actions app on the current SHA of representative PRs; sample evidence exists in PR #319 but must be refreshed before change.
4. Verify that the proposed CODEOWNERS paths match actual financial files. Create CODEOWNERS only after the real owner is selected and approves the map.

## Proposed policy change — staged, administrator-only

Keep the existing `main-governance` ruleset enforcement active. Preserve at least one approval, stale-review dismissal, last-push approval, deletion and non-fast-forward protections. Require code-owner reviews **only after** a valid CODEOWNERS file is merged and owners have been verified.

Proposed required check contexts (all must be tied to the verified `github-actions` app):
- `retired-auth-contract`
- `validate-stripe-ingress`
- `validate-app`
- `validate-canonical-balances`
- `validate-admin`
- `validate-web`
- `validate-profile-authority`
- `validate-legacy-browser-authority`
- `validate-product-family`
- `CodeQL (actions)`
- `CodeQL (javascript-typescript)`
- `CodeQL (python)`

Wallet-specific `validate-customer-wallet-test-ownership` should be separately assessed for applicability to all branches before making it globally required. Do not enforce skipped `Proof` or `Supabase Preview` contexts as unconditional requirements.

## Artemy configuration

Configure `ARTEMY_CODEX_LOGIN` only to an independently verified GitHub identity actually used for current exact-head reviews. Configure `ARTEMY_SENSITIVE_OWNERS` only to eligible human owner logins approved by the organization. A bot or repository author is not a substitute for required independent human approval.

Investigate the `pull_request_target` zero-job `startup_failure` with GitHub Actions administration. The same trusted-main workflow succeeds on `workflow_run` triggers, so the acceptance Python script is not proven defective. Preserve read-only workflow permissions and never execute PR code under privileged triggers.

## Validation and rollback

After each admin-approved change: inspect effective ruleset, confirm CODEOWNERS resolution on a disposable draft PR, verify that exact-head checks report correctly and that an eligible human can submit a review. Validate that a missing check or stale approval **blocks** a merge; validate that a fully reviewed clean PR is not deadlocked. If unexpectedly blocked, restore the exported ruleset after explicit administrator authorization and document the incident.

## Wallet Preview release boundary

Do not deploy PR #306 to a project inheriting shared Preview provider secrets. A dedicated SSO-protected project or reviewed custom environment must have an explicitly audited Dev-only credential allowlist, all financial actions disabled, and no production aliases. Existing Vercel project creation returned 403; an administrator must resolve access. Privy Dev provider verification and independent exact-head approval remain mandatory. Hosted Dev migration and production release require separate explicit approvals.

## Current disposition

**BLOCKED** pending verified owner, administrator change approval, event-specific Actions startup remediation and isolated Preview target. No ruleset, secret, deployment, migration or permission mutation is authorized by this ticket.
