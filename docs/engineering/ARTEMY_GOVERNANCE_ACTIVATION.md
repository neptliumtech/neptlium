# Artemy activation — owner governance and independent acceptance

**Investigation:** 2026-12-13; canonical repository `neptliumtech/neptlium`. **This document is an action plan, not applied GitHub settings.** Exact verified main after an external merge of PR #277: `b24809ccee8fa9d86527f38ecc9fd66afe305bc4`.

## Historical GitHub authority (2026-12-13)

For the current ruleset and NEA verification, use [GitHub governance](GITHUB_GOVERNANCE.md#current-verified-state-2026-12-19). The observations below describe the original investigation, not today's settings.

- `main-governance` ruleset **25505655** enforces only branch deletion. The `Copilot review for default branch` ruleset **25513250** enforces non-fast-forward and Copilot review; it has `review_draft_pull_requests=true`, `review_on_push=false`. Neither enforces a minimum approving human review, CODEOWNER acceptance, or required statuses. Do not interpret Copilot as Codex.
- `.github/CODEOWNERS`, `CODEOWNERS`, and `docs/CODEOWNERS` were absent at the investigation baseline.
- GitHub identifies `Mfoxdavid` and `neptliumlabs` as repository admins. **This does not establish they are different human people**, or that either is an independent reviewer for changes authored from the other account. Verify the individuals and separation of duties before assigning mandatory sensitive-owner status.
- `artemy-pr-evidence-advisory` is now on merged `main`. Completed [example workflow-run evidence](https://github.com/neptliumtech/neptlium/actions/runs/49061605660) proves the metadata-only reporter ran; it is not a candidate-head required check, a signed certification, or permission to merge.

## Owner-only actions — recommended ordered sequence

1. **Independent humans:** Identify at least one trusted natural person with repository read/write access who is not the author, last pusher or implementation reviewer of their own change. Decide the security/financial owners separately from convenience accounts. Obtain explicit acceptance to perform reviews; do not assume `neptliumlabs` qualifies merely because it has admin access.
2. **CODEOWNERS proposal:** After people/team are verified, put a reviewed file under `.github/CODEOWNERS`. Own the CODEOWNERS file and workflow/ruleset policy itself. Mark `apps/api/**`, `apps/treasury/**`, `apps/pay/**`, `apps/admin/**`, `apps/app/**`, `supabase/**`, `packages/**`, `.github/**`, `AGENTS.md`, `docs/financial/**`, and `scripts/**` as sensitive. Remember GitHub selects the last matching CODEOWNERS pattern; review ordering and all paths.
3. **Ruleset approval, separate from this PR:** As an authorized repository owner, modify/add an active ruleset targeting only `refs/heads/main`. Require PR, one or more approving human reviews, `require_code_owner_review`, `dismiss_stale_reviews_on_push`, `require_last_push_approval`, and conversation resolution. Remove bypasses that would permit ordinary agents to push directly. Do not delete or weaken existing rulesets. Beware enforcement can block all merges until approved owners are actually available.
4. **Only always-reporting checks:** Require actual CI job contexts `retired-auth-contract`, `validate-stripe-ingress`, `validate-app`, `validate-canonical-balances`, `validate-admin`, `validate-web`, `validate-profile-authority`, `validate-legacy-browser-authority`, `validate-product-family`, and each CodeQL language job. Check that each context truly reports on every PR to main; do not require path-filtered, experimental, or base-branch `artemy-pr-evidence-advisory` jobs. Pin expected GitHub Actions identity where GitHub allows.
5. **Codex automation:** Use [Codex Code Review settings](https://chatgpt.com/codex/cloud/settings/code-review) to enable eligible GitHub PR reviews, verify app installation/account permissions and real review-bot login, and test new PR, draft and new-commit behavior. Only then set repository variable `ARTEMY_CODEX_LOGIN` to the verified exact bot login. Official reviews may be `COMMENTED`, not `APPROVED`; do not claim a clean review until a reliable API completion/result mapping is established and separately tested. Review comments are not human approvals.
6. **Owner list:** Configure `ARTEMY_SENSITIVE_OWNERS` only with confirmed independent human accounts with appropriate GitHub permissions. A list of logins is not proof of actual CODEOWNERS file membership; maintain the canonical file/ruleset as authority and independently audit identity.
7. **Activation proof:** In a fresh routine PR and a fresh sensitive PR, record exact head SHA; demonstrate refresh on new commits, missing CodeQL/Codex, skipped checks and a rejected inappropriate owner. Verify GitHub itself prevents sensitive merges until an eligible human approves the **current revision**. Use branch metadata and workflow logs, never real financial records.

## Security-review priority

The follow-up hardening in [PR #278](https://github.com/neptliumtech/neptlium/pull/278) authenticates GitHub Actions check-run origin through official workflow-run metadata and expected workflow path, preventing a PR from manufacturing an arbitrary same-named successful check as acceptance evidence. A modified *trusted workflow path* still remains sensitive and requires real code-owner review. Test the exact revision before merge; do not label a successful CI report as accepted governance.

## Acceptance verdict

**BLOCKED for full autonomous review acceptance and protected sensitive-merge enforcement** until CODEOWNERS, actual owner independence, required review rulesets and the Codex integration have been separately verified. Activation decisions require human governance. This proposal makes no app, permission, ruleset, payment, migration or deployment change.
