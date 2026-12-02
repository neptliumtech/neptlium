# GitHub governance

## Verified state — 2026-09-24

The repository exposes no repository rulesets. The `main` branch is reported by the branches API as `protected: false`. The connected GitHub integration has repository content/admin metadata access but cannot read or mutate the branch-protection administration endpoint; the protection endpoint returns `403 Resource not accessible by integration`.

Therefore protection is a **configuration blocker**, not silently treated as complete.

## Required main policy

Configure GitHub so normal changes to `main` require a pull request; force pushes and branch deletion are blocked; conversations are resolved before merge; and administrators retain explicit emergency recovery rather than weakening normal policy.

Required checks must use exact stable check names and must not include path-filtered checks whose absence would deadlock unrelated PRs. Based on current workflow behavior, the stable always-on PR gates are:

- `CI / validate-stripe-ingress`
- `CI / validate-app`
- `CI / validate-web`
- `Supabase Auth Source Contract / retired-auth-contract`
- `Neptlium Product Family Validation / validate`

`Platform Core Validation / validate` and `Web Production Browser QA / Local production browser QA` are specialized path-aware gates and should not be globally required unless GitHub rules are configured to handle their non-applicable state safely.

Reverify exact check names immediately before enabling protection.

## Engineering identities (TRANSITION)

**Status: NOTHING BELOW HAS BEEN PROVISIONED.** No GitHub App, environment, environment secret/variable, OpenAI project or ruleset described here exists as a result of this change. Until the executive provisions them, the CEI jobs (`audit`, `implementation`) and the NEA jobs (`independent-review`, `record-independent-review`, `independent-review-failure-diagnostics`) in `.github/workflows/codex-engineering.yml` fail closed at their preflight step, before any OpenAI call, token minting or commit status.

**CURRENT (source):** CEI jobs run in GitHub environment `cei-implementation` and reference only `secrets.CEI_OPENAI_API_KEY`. NEA jobs run in environment `nea-review`, reference only `NEA_*` secrets/variables, and use a NEA GitHub App installation token minted by `actions/create-github-app-token` (pinned by commit SHA) for all pull request, issue-comment and status access. The shared `secrets.OPENAI_API_KEY` is no longer referenced. CEI publication (`publish-certification`) still uses `GITHUB_TOKEN`; the record job reads its own run's job conclusions with a read-only `GITHUB_TOKEN` (`actions: read`) because the NEA App holds no Actions permission.

**NEA status contract (CURRENT source, not yet executed on trusted main):** `scripts/codex/nea_review.py` re-reads the live PR and refuses to post unless its head equals the reviewed head, then posts commit status context `nea-01/independent-review` on that exact head SHA with the NEA App token: `success` only for a PASS with verified independent adjudication, `pending` for an unadjudicated PASS, `failure` for CHANGES REQUIRED, BLOCKED or an unsuccessful review run. The description is bound to the source review run and attempt; `target_url` links to that run attempt. A new push produces a head with no status.

**TARGET — the executive must provision:**

1. GitHub App `neptlium-cei`, installed on `neptliumtech/neptlium` only (“Only select repositories”), no webhook. Repository permissions: Contents read and write (branch writes limited by ruleset to authorized non-`main` branches), Pull requests read and write, Metadata read. TRANSITION: the workflow does not yet use this App; wiring it is separate reviewed work.
2. GitHub App `neptlium-nea`, installed on `neptliumtech/neptlium` only, no webhook. Repository permissions: Commit statuses read and write, Pull requests read, Issues read, Contents read, Metadata read. Nothing else.
3. Environment `nea-review`: no required reviewers; deployment branches restricted to selected branch `main` only. Environment secrets `NEA_OPENAI_API_KEY` and `NEA_APP_PRIVATE_KEY` (the `neptlium-nea` private key); environment variable `NEA_APP_ID` (numeric App ID). `NEA_REVIEW_MODEL` and `NEA_APPROVED_MODELS` remain required variables and should also be environment-scoped here.
4. Environment `cei-implementation`: deployment branches restricted to `main` only. Environment secret `CEI_OPENAI_API_KEY`.
5. Create `NEA_*` and `CEI_*` values only as environment secrets/variables, never at repository or organization level, where every job could read them. Create both environments with branch restrictions before the first dispatch: GitHub auto-creates an unprotected environment when a job first references a missing one. After verified migration, delete the repository secret `OPENAI_API_KEY`.
6. A dedicated OpenAI project for NEA, separate from the CEI key's project, with a monthly budget configured. `NEA_OPENAI_API_KEY` is a restricted project key that permits only what `POST /v1/responses` requires; all other resources are disabled. Verify the exact OpenAI permission names when provisioning.
7. After provisioning and one verified trusted-main NEA run, a `main` ruleset requiring status check `nea-01/independent-review` with its source pinned to the `neptlium-nea` App, applied to security-sensitive paths. GitHub required status checks are not path-conditional. The executive must either require the check on every pull request to `main`, or approve a separately reviewed mechanism for path scoping. That mechanism must not leave unrelated pull requests waiting for a status that will never arrive (see Required main policy above). The executive must also enumerate the security-sensitive paths, at minimum `.github/workflows/**` and `scripts/codex/**`.

Report each item as PASS, FAIL, BLOCKED or NOT RUN only from actual GitHub/OpenAI configuration evidence.
