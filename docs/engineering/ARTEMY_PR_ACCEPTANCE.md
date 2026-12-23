# Artemy — automatic PR evidence and human acceptance

**Status:** proposed, not activated on `main` until the reviewed PR is merged. Governing baseline: `neptliumtech/neptlium:main` at `02d35f41e437ede4855d4f27ed10f21bae5e4d39` (2026-12-13). `Artemy` is the proposed PR-reporting capability in Neptlium's **Artemis** assurance plane, not another database, reviewer identity, merger, or runtime authority.

## Existing verified setup

- `main` already runs CI, CodeQL Advanced, Authentication Cutover Guard Contract, and Neptlium Product Family Validation. Reuse their existing check names and outcomes, not invented statuses.
- Rulesets observed: `main-governance` only protects deletion; `Copilot review for default branch` has `review_draft_pull_requests=true`, `review_on_push=false`; it is **GitHub Copilot** review, not evidence of Codex review.
- Branch protection reports no enforced required checks; no required PR approvals or stale-review dismissal were found in active rulesets. `.github/CODEOWNERS` and root `CODEOWNERS` were not present. Owner policy review is needed.
- Existing CEI/NEA `.github/workflows/codex-engineering.yml` is an independent `workflow_dispatch` path restricted to trusted main, not automatic Codex Cloud GitHub review; do not confuse the systems or reuse review secrets.
- OpenAI's official Codex Code Review can be configured through [Codex Cloud code review settings](https://chatgpt.com/codex/cloud/settings/code-review). Use the connected GitHub repository and **enable automatic reviews** for eligible PRs, including whether drafts and pushes to existing PRs receive review. The integration's actual bot identity, behavior and owner permission must be verified on a test PR. Repository source alone cannot enable or certify that external setting.

## Automation and trust boundary

`.github/workflows/artemy-pr-signal.yml` runs a fixed, unprivileged signal on PR activity and review submission or dismissal targeting main. It uses no checkout, secrets, artifacts, or candidate scripts. Completion starts the default-branch `.github/workflows/artemy-pr-acceptance.yml` advisory through `workflow_run`. The advisory also listens to the existing CI completions, a bounded scheduled reconciliation, and manual dispatch. It derives target numbers from GitHub's run associations or a single bounded commit lookup. A signal with no association can also query one bounded head repository/branch page scoped to open main PRs and verify the returned head repo and branch. Unresolved completion signals emit an advisory and defer to scheduled reconciliation without scanning another PR inventory. GitHub can suppress PR workflows when a PR has merge conflicts. The six-hour schedule and manual dispatch check the latest 40 open PRs targeting main, ordered by update time. For conflicted or older PRs outside that window, use the read-only workflow dispatch input `pr_number` to reconcile one exact PR. The target must still be open against canonical main. A signal only selects records for the advisory to fetch independently from GitHub. The collector requires canonical open main-target state before collection and rechecks it with both SHAs and stable boolean draft state before rendering. Fork workflow associations may identify an eligible PR. A SHA lookup matches the reported head repository and branch when available, and falls through to the bounded branch lookup if the SHA is shared by an unrelated PR. It **checks out only `main`**, never PR head, runs only audited standard-library Python from trusted main, requests read-only GitHub API permission, and reads filenames, check-runs, review metadata and current SHA. The reporter cannot execute candidate code, download artifacts or obtain deployment or financial secrets. Nothing grants merge, deployment, provider or migration authority.

`scripts/artemy/pr_acceptance.py` rereads head and base after fetching all evidence and rejects a moving target. It tracks all always-on CI and CodeQL check contexts by exact check-run head SHA. Missing, skipped, cancelled, neutral, failed, pending or conflicting records are **not PASS**. A required Actions check also needs the allowlisted workflow's file at the exact base and head to match the trusted-main checkout. Changed or unavailable definitions are inconclusive. Classification includes both names of a renamed file and blocks if the original name is absent. A mandatory Codex review must be attributable to a verified exact bot login and the same head. A `COMMENTED` review or absence of inline findings is **not clean evidence**; the initial model only accepts an explicitly `APPROVED` exact-head Codex review with a reliably readable zero inline finding inventory. This conservative contract may need a separate verified mapping if the official integration uses a different completion signal. Do **not** coerce it to PASS based on silence.

The report is surfaced as the `artemy-pr-evidence-advisory` GitHub Actions job summary. This is an **advisory**, not a GitHub required check bound to the PR head: a `workflow_run` report is normally associated with the trusted base workflow run rather than the candidate head. Do not configure it as a required head check until a reviewed GitHub App publishes signed/exact-head checks with a correct trust model. The test-only `artemy-policy-contract` job is safe to run on a PR because it uses synthetic fixtures, no tokens with write rights and no production secrets, and cannot publish acceptance.

## Changed surfaces and reviewer authority

Routine is restricted to public web, docs/status and selected documentation-only paths; everything else (API, authenticated app, shared packages, migrations, provider and admin code, GitHub workflows, root `AGENTS.md`, and unknown paths) is **SENSITIVE** until governed policy explicitly narrows it. Names in PR metadata and filenames are treated as untrusted.

For **all** changes, the existing governance target requires a non-author human approval at the exact head. Sensitive changes additionally require an eligible independently appointed owner (not the PR author). A separate governance change must provide CODEOWNERS and the verified eligible team/person membership; this PR does not guess who that is. The reporter queries the rules GitHub reports as effective on main, including parent rules and exclusions already resolved by GitHub. Required approvals with stale-approval dismissal apply to routine and sensitive changes. The full set of always-on required checks must also be enforced. An unset or unverifiable protection results in **BLOCKED**, even when CI is green.

One current report requires the repo, PR number, exact base SHA/head SHA, sensitivity reason, real check outcomes with links, Codex review state and comments if reliably exposed, missing/stale evidence and human decision. Dispositions:
- `CHECKS SATISFIED`: *only* source current, all expected checks PASS, verified Codex explicit acceptance and findings state, current eligible non-author human approval, and enforced GitHub protections. It **does not authorize merge or release**.
- `READY FOR HUMAN SIGN-OFF`: routine PR with otherwise complete evidence awaiting human approval. Sensitive PRs without a required qualified owner remain BLOCKED.
- `BLOCKED`: required evidence, reviewer identity, approval, source revision, protected ruleset or check is missing/inconclusive; never imply clean review from silence.

See the [verified owner activation checklist](ARTEMY_GOVERNANCE_ACTIVATION.md) for current rulesets, CODEOWNERS and Codex setup requirements.

## Operator setup — separate owner approval required

1. **Codex integration:** [Open code-review settings](https://chatgpt.com/codex/cloud/settings/code-review), select `neptliumtech/neptlium`, enable automatic Codex Code Review for intended PRs, check whether drafts and new commits trigger fresh reviews; test a real PR. This app-side toggle is **not managed by this repository PR**. See [official OpenAI guidance](https://developers.openai.com/blog/custom-code-review-rules-for-codex).
2. **Review bot identity:** after verifying the actual GitHub review author, set repo variable `ARTEMY_CODEX_LOGIN` to its exact login. Do not infer this from GitHub Copilot, an issue mention, or check-run display name.
3. **Human ownership:** assign one or more eligible, distinct human financial/security owners through reviewed CODEOWNERS and configure `ARTEMY_SENSITIVE_OWNERS` only after independently verifying team membership and permissions. Do not make the PR author an eligible approver for their own change.
4. **Ruleset enforcement:** owner separately authorizes a PR ruleset for main (minimum one approval, dismissal on new head, review required for sensitive changes, conversation resolution as appropriate) and always-on required checks as named by actual GitHub. Do not make path-filtered jobs required. **No permission or ruleset change is authorized by this PR**.
5. **Verification:** test a routine PR, sensitive API/SQL PR, push a new head to invalidate old evidence, and disable a check or Codex in isolated test data. Check the advisory job summary for BLOCKED/READY states and inspect exact run links. Obtain a distinct human reviewer decision before any merge.

## Local and CI contract

```sh
python3 -m unittest discover -s scripts/artemy -p 'test_*.py' -v
python3 -m py_compile scripts/artemy/pr_acceptance.py
```

Only the test workflow executes on candidate PR code, never with report-publishing privileges. No customer identities, balance data or live financial transactions are needed.

**Known limitations:** current repository has no verified Codex review bot identity, no CODEOWNERS, no enforced PR required-status checks/approvals, and no verified clean-review completion schema. Therefore actual sensitive PRs must remain **BLOCKED** until owner actions and independently verified evidence are complete. GitHub summary is a report, not an enforced merge gate. Existing Artemis/NEA and human governance retain separate acceptance and release authority.

### Verified CI and reviewer scope

The advisory paginates all check runs within its existing bound. A displayed
name or details link alone is insufficient. The official GitHub Actions app,
check-suite ID, run, latest attempt, and job must agree with the exact check
ID and conclusion. Pull-request integration evidence requires the exact PR's
head and base association and a base that still matches live main before and
after collection. Push checks, unavailable definitions, and different-version
checks cannot supply an integration pass. Older attempts of a run cannot
supersede the current verified attempt, and contradictory verified checks
from different runs stay inconclusive. Effective main status rules must
identify the GitHub Actions app for each required context.

A current review must identify a non-author human with verified repository
write, maintain, or admin permission. Positive human evidence also requires
GitHub's effective approval decision for the same base and head. Sensitive
paths, including the original name of a renamed sensitive file, require
approval by a configured eligible owner who is named in the effective
CODEOWNERS entry at the exact base. The collector supports unambiguous
root-anchored paths and the global wildcard with last-match precedence.
Unsupported patterns and unresolved teams do not establish eligibility.
Repository owner policy and actual GitHub protection settings are unchanged
by this advisory.
