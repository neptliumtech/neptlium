# GitHub governance

This is the canonical governance configuration for `neptliumtech/neptlium`. It separates the verified **CURRENT** GitHub state from the **TARGET** configuration the repository owner applies. Agents document and prepare; only an owner changes GitHub settings, rulesets, environments, secrets, Pages or permissions. No step below has been applied by this document.

## CURRENT: verified state, 2026-12-10

Gathered read-only through the GitHub API and repository source on 2026-12-10.

### Branch protection and rulesets

- `gh api repos/neptliumtech/neptlium/branches/main` reports classic branch protection disabled (`protection.enabled: false`) and required status check enforcement off.
- Rules effective on `main`: `deletion`, `non_fast_forward` and `copilot_code_review`.
- Repository ruleset `main-governance` (id `25505655`) contains only `deletion`. The source of the effective `non_fast_forward` and `copilot_code_review` rules was not identified in that ruleset. Owner check: `gh api "repos/neptliumtech/neptlium/rulesets?includes_parents=true"` and `gh api orgs/neptliumtech/rulesets`.
- No pull request rule and no required status check rule is enforced on `main`.
- The repository is public. Merge commits, squash merges and rebase merges are all allowed.

### Direct pushes to `main`

Commits `dbf2c78f` ("Add GitHub Actions workflow for Next.js deployment") and `71c921c3` ("Update README.md") reached `main` as direct web-UI pushes by `neptliumlabs` without a pull request. Both admin collaborators, `neptliumlabs` and `Mfoxdavid`, can currently push directly to `main` because no pull request rule exists.

### Environments

| Environment                                                                                                                | Deployment branch policy | Referenced by workflow                | Observation                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `github-pages`                                                                                                             | Custom branch policy     | `nextjs.yml` (removed by this change) | GitHub Pages is enabled: `build_type: workflow`, `public: true`, `https_enforced: false`. No Pages deployment exists.                            |
| `nea-review`                                                                                                               | **None**                 | `codex-engineering.yml` NEA jobs      | Any branch whose workflow file names this environment could run in it.                                                                           |
| `cei-implementation`                                                                                                       | Does not exist           | `codex-engineering.yml` CEI jobs      | GitHub auto-creates an unprotected environment when a job first references a missing one.                                                        |
| `Preview – neptlium-*` and `Production – neptlium-*` for `admin`, `api`, `app`, `docs`, `pay`, `status`, `treasury`, `web` | None                     | None                                  | Vercel deployment-record environments. Latest `Production – neptlium-api` record is `c2bd256e` (2026-11-16), stale against the served API build. |
| An environment named after the retired legacy product workspace                                                            | None                     | None                                  | Name intentionally not written here: `scripts/validate-product-hierarchy.mjs` rejects that legacy token in tracked files.                        |
| `VERCEL_AUTOMATION_BYPASS_SECRET`                                                                                          | None                     | None                                  | An environment named like a secret. No workflow or tracked file references it.                                                                   |

### Engineering runner state

The Codex Engineering Runner (`.github/workflows/codex-engineering.yml`) is `workflow_dispatch` only and every job is gated on `refs/heads/main`. It references secrets `CEI_OPENAI_API_KEY`, `NEA_OPENAI_API_KEY` and `NEA_APP_PRIVATE_KEY` and variables `NEA_APP_ID`, `NEA_REVIEW_MODEL` and `NEA_APPROVED_MODELS`. The last 13 of 13 runs failed at "Preflight NEA identity"; run `47981726236` names all five NEA values as missing. NEA-01 has therefore **never produced a trusted-main review**, and no `nea-01/independent-review` status has been posted by it.

### Workflow removed by this change

`.github/workflows/nextjs.yml` was added by direct push `dbf2c78f`. It is the GitHub Pages Next.js starter template: it triggered on push to `main` and dispatch, requested `pages: write` and `id-token: write`, ran `npm ci` at the repository root (the repository uses pnpm and has no `package-lock.json`) and `next build` at the root (there is no root Next.js application). Run `47979633875` failed at Setup Node ("Dependencies lock file is not found") and deploy was skipped. GitHub Pages is not part of the deployment topology: the eight production surfaces deploy through Vercel (see [Deployment](../operations/DEPLOYMENT.md)).

## TARGET: `main` integration policy

All changes reach `main` through a pull request. Nobody, including admins and automation, pushes directly, force-pushes or deletes `main`. Every pull request needs one approving review from someone other than the last pusher, resolved conversations, and passing always-running checks on a branch that is up to date with `main`.

### Required status checks

GitHub required status checks are not path-conditional. A required check that a workflow path filter skips never reports, so every pull request that does not touch those paths would wait forever. Only checks that run on **every** pull request to `main` are eligible. Verified from workflow source at `dbf2c78f`:

| Check context (job name)                                                                   | Workflow                                                           | Trigger                                                     | Eligible |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------- | -------- |
| `retired-auth-contract`                                                                    | Authentication Cutover Guard Contract (`auth-reference-audit.yml`) | `pull_request`, no branch or path filter                    | Yes      |
| `validate-stripe-ingress`                                                                  | CI (`ci.yml`)                                                      | `pull_request` to `main`, no path filter                    | Yes      |
| `validate-app`                                                                             | CI                                                                 | same                                                        | Yes      |
| `validate-canonical-balances`                                                              | CI                                                                 | same                                                        | Yes      |
| `validate-admin`                                                                           | CI                                                                 | same                                                        | Yes      |
| `validate-web`                                                                             | CI                                                                 | same                                                        | Yes      |
| `validate-profile-authority`                                                               | CI                                                                 | same                                                        | Yes      |
| `validate-legacy-browser-authority`                                                        | CI                                                                 | same                                                        | Yes      |
| `validate-product-family`                                                                  | Neptlium Product Family Validation (`product-family-validate.yml`) | `pull_request`, no branch or path filter                    | Yes      |
| `Vercel project integration contracts`, `Shared UI typecheck`                              | Vercel CI (`vercel-ci.yml`)                                        | path filter `apps/**`, `packages/**` and build files        | No       |
| `Local production browser QA` (and `App account entry browser smoke`, proposed by PR #258) | Web Production Browser QA (`web-preview-browser-qa.yml`)           | path filter `apps/web/**`, `packages/ui/**` and build files | No       |
| `validate`                                                                                 | Platform Core Validation (`platform-core-validate.yml`)            | path filter `apps/api/**`, `supabase/migrations/**`         | No       |
| `security-tests`                                                                           | CEI security tests                                                 | path filter                                                 | No       |
| `disposable-rls`                                                                           | Isolated PostgreSQL RLS security proof                             | path filter                                                 | No       |
| `semantic-surfaces`                                                                        | Web Semantic Surface QA                                            | path filter                                                 | No       |

None of the eligible jobs has a job-level `if:` condition. Path-filtered checks remain mandatory review evidence when they run; reviewers must inspect them, but they are not configured as required.

**Unique check name.** Platform Core Validation (path-filtered) and the Codex runner (dispatch-only) also define jobs named `validate`. This change sets `name: validate-product-family` on the Product Family job so the required context is unambiguous. Apply the ruleset only after this change is on `main`; open pull requests report `validate-product-family` after they are updated with `main`, which the strict status-check policy requires anyway.

**NEA status (TRANSITION).** `nea-01/independent-review` is SHA-scoped advisory evidence, never exact-PR merge authority. Do not require it until a trusted merge boundary enforces the exact PR, base/head, current review, independent human approval and CI through the protected update.

### Merge method

The ruleset allows merge commits only. NEA merged-mode verification (`scripts/codex/nea_review.py` and the `independent-review` job) requires the merge commit to have exactly two parents, base then head; squash and rebase merges would make that verification impossible. For the same reason `required_linear_history` is **not** included.

### Signatures

`required_signatures` is **not** included. Agent and local commits are currently unsigned and no signing identity has been provisioned for contributors or automation; requiring signatures now would block normal pull requests without improving review binding. Revisit after signing identities exist.

### Bypass and emergency recovery

The ruleset has **no bypass actors**. Owner decision recorded here: there is no standing emergency bypass. In a genuine emergency an admin may set the ruleset enforcement to `disabled`, merge the minimal fix through a pull request, and restore `active` immediately. That change is recorded in the ruleset history and organization audit log and must be reported in the incident record. Any later decision to add a standing bypass actor must be recorded in this document first.

### Ruleset JSON

Save as `ruleset.json`. `integration_id` `15368` is the GitHub Actions app; verify it before applying (owner step 1).

```json
{
  "name": "main-integration",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": {
      "include": ["refs/heads/main"],
      "exclude": []
    }
  },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 1,
        "dismiss_stale_reviews_on_push": true,
        "require_code_owner_review": false,
        "require_last_push_approval": true,
        "required_review_thread_resolution": true,
        "allowed_merge_methods": ["merge"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "retired-auth-contract", "integration_id": 15368 },
          { "context": "validate-stripe-ingress", "integration_id": 15368 },
          { "context": "validate-app", "integration_id": 15368 },
          { "context": "validate-canonical-balances", "integration_id": 15368 },
          { "context": "validate-admin", "integration_id": 15368 },
          { "context": "validate-web", "integration_id": 15368 },
          { "context": "validate-profile-authority", "integration_id": 15368 },
          { "context": "validate-legacy-browser-authority", "integration_id": 15368 },
          { "context": "validate-product-family", "integration_id": 15368 }
        ]
      }
    }
  ]
}
```

No NEA ruleset addition is authorized while exact-PR enforcement is unimplemented.

There is no `CODEOWNERS` file, so code-owner review is off. The existing `copilot_code_review` rule is left unchanged.

## Owner steps

Agents do not run these. Each step lists the GitHub UI path and the equivalent `gh` command. Run them in order; restrict environments **before** any secret is added, because `nea-review` currently has no branch policy and a workflow on any branch could name it.

1. **Verify check names and source app.** On a recent pull request head: `gh api "repos/neptliumtech/neptlium/commits/<HEAD_SHA>/check-runs?per_page=100" --jq '.check_runs[] | [.name, .app.id, .app.slug] | @tsv'`. Confirm the nine contexts above appear with app id `15368` (`github-actions`). If any name or id differs, correct `ruleset.json` before applying.
2. **Apply the ruleset.** UI: Settings > Rules > Rulesets > New ruleset > New branch ruleset, or Import a ruleset with `ruleset.json`. CLI: `gh api -X POST repos/neptliumtech/neptlium/rulesets --input ruleset.json`. Verify: `gh api repos/neptliumtech/neptlium/rules/branches/main`. Then confirm a direct push to `main` is rejected and an open pull request shows the required checks. `main-governance` (`25505655`) becomes redundant; keep or delete it (`gh api -X DELETE repos/neptliumtech/neptlium/rulesets/25505655`) after the new ruleset is verified active.
3. **Restrict `nea-review` to `main` with required reviewers.** UI: Settings > Environments > `nea-review` > Deployment branches and tags: Selected branches and tags, add rule `main`; Required reviewers: add the approver(s); enable Prevent self-review. CLI (reviewer ids from `gh api users/<login> --jq .id`):

   ```sh
   gh api -X PUT repos/neptliumtech/neptlium/environments/nea-review --input - <<'JSON'
   {
     "prevent_self_review": true,
     "reviewers": [{ "type": "User", "id": <REVIEWER_USER_ID> }],
     "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true }
   }
   JSON
   gh api -X POST repos/neptliumtech/neptlium/environments/nea-review/deployment-branch-policies -f name=main -f type=branch
   ```

   Each NEA job (`independent-review`, `record-independent-review`, `independent-review-failure-diagnostics`) then waits for environment approval by someone other than the dispatcher. NEA adjudication separately requires an exact report-bound Conversation comment from an independently attributable, active organization member or owner who is neither the PR author nor the original dispatcher, so with two admins the roles must be planned per review. The candidate membership verification described below does not remove any formal review requirement.

4. **Create `cei-implementation` restricted to `main`.** UI: Settings > Environments > New environment `cei-implementation`, Selected branches and tags: `main`; add required reviewers if implementation dispatches should be approved. CLI:

   ```sh
   gh api -X PUT repos/neptliumtech/neptlium/environments/cei-implementation --input - <<'JSON'
   { "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
   JSON
   gh api -X POST repos/neptliumtech/neptlium/environments/cei-implementation/deployment-branch-policies -f name=main -f type=branch
   ```

5. **Provision values by name only, as environment secrets and variables.** Never at repository or organization level. UI: Settings > Environments > (environment) > Environment secrets / Environment variables. CLI (`gh secret set` prompts for the value; never paste values into issues, PRs, logs or this document):

   ```sh
   gh secret set NEA_OPENAI_API_KEY --env nea-review --repo neptliumtech/neptlium
   gh secret set NEA_APP_PRIVATE_KEY --env nea-review --repo neptliumtech/neptlium < <PATH_TO_NEPTLIUM_NEA_PRIVATE_KEY_PEM>
   gh variable set NEA_APP_ID --env nea-review --repo neptliumtech/neptlium --body <NEA_APP_ID>
   gh variable set NEA_REVIEW_MODEL --env nea-review --repo neptliumtech/neptlium --body <MODEL_ID>
   gh variable set NEA_APPROVED_MODELS --env nea-review --repo neptliumtech/neptlium --body <COMMA_SEPARATED_MODEL_IDS>
   gh secret set CEI_OPENAI_API_KEY --env cei-implementation --repo neptliumtech/neptlium
   ```

   Verify names only: `gh secret list --env nea-review`, `gh variable list --env nea-review`, `gh secret list --env cei-implementation`. Then dispatch one NEA review from `main` and inspect the report and provenance before step 9.

6. **Remove the mis-named `VERCEL_AUTOMATION_BYPASS_SECRET` environment.** First confirm nothing uses it: `git grep -n VERCEL_AUTOMATION_BYPASS_SECRET origin/main -- .github` returns nothing (true at `dbf2c78f`), and list what it holds by name: `gh api repos/neptliumtech/neptlium/environments/VERCEL_AUTOMATION_BYPASS_SECRET/secrets --jq '.secrets[].name'` and `.../variables --jq '.variables[].name'`. If it holds a Vercel automation bypass value, the owner decides whether that value is still needed in a correctly named, branch-restricted environment, and rotates it in Vercel if its exposure scope is unknown. Then UI: Settings > Environments > `VERCEL_AUTOMATION_BYPASS_SECRET` > Delete environment. CLI: `gh api -X DELETE repos/neptliumtech/neptlium/environments/VERCEL_AUTOMATION_BYPASS_SECRET`.
7. **Disable GitHub Pages after the workflow removal merges.** After this change is merged and `origin/main` no longer contains `.github/workflows/nextjs.yml`: `gh api -X DELETE repos/neptliumtech/neptlium/pages` (UI: Settings > Pages; use the API when the UI offers no disable control for the GitHub Actions source). Then delete the environment: UI Settings > Environments > `github-pages` > Delete environment, or `gh api -X DELETE repos/neptliumtech/neptlium/environments/github-pages`. Verify `gh api repos/neptliumtech/neptlium/pages` returns 404.
8. **Set Vercel production promotion controls.** Vercel dashboard steps only; see [Controlled production promotion](../operations/DEPLOYMENT.md#controlled-production-promotion).
9. **NEA enforcement (BLOCKED).** Keep the SHA status advisory. Obtain separate acceptance of the protected exact-PR merge boundary; only then consider pinning a required check to the verified App.
10. **Retire the shared key.** After verified migration, delete the repository secret `OPENAI_API_KEY` (`gh secret delete OPENAI_API_KEY --repo neptliumtech/neptlium`); no workflow references it at `dbf2c78f`.

Report each step as PASS, FAIL, BLOCKED or NOT RUN only from actual GitHub, Vercel or OpenAI configuration evidence.

## CEI and NEA responsibilities

| Concern                                          | CEI (Codex Engineering Implementation)                      | NEA (Neptlium Engineering Assurance)                                                                          | Humans (owner, reviewers)                             |
| ------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Source changes                                   | Implements on authorized non-`main` branches only           | Never mutates source                                                                                          | Author and review changes                             |
| Execution context                                | `cei-implementation` environment, `CEI_OPENAI_API_KEY` only | `nea-review` environment, `NEA_*` values and the `neptlium-nea` App only; dispatched from trusted `main`      | Dispatch and approve environment runs                 |
| Candidate code                                   | Produces candidate patches; candidate is untrusted          | Reads the bound diff and context; never executes candidate code with secrets                                  | Inspect patches and reports                           |
| Review binding                                   | None                                                        | Binds repository, PR, head, base, diff digest, run and attempt; a changed head or base invalidates the review | Adjudicate PASS with a separate, attributable comment |
| Attestation                                      | Never attests its own work                                  | Never self-attests; `success` status requires independent human adjudication                                  | Decide merge eligibility                              |
| Merge                                            | Never merges                                                | Never merges                                                                                                  | Merge through the ruleset                             |
| Deploy and promotion                             | Never deploys; holds no production credentials              | No deployment authority                                                                                       | Promote each surface after its gates                  |
| Production database, providers, Vercel promotion | No authority                                                | No authority                                                                                                  | Separately authorized owners only                     |

Jobs that need explicit attention:

- `validate` in `codex-engineering.yml` checks out the target branch, applies the candidate patch and runs `pnpm install` and builds. It executes candidate code. It has no `environment:` and references no secrets; keep it secret-free and outside `nea-review` and `cei-implementation`.
- `publish-certification` holds `contents: write` through `GITHUB_TOKEN` and writes only to `feat/cei-01c-certification` after an attested binding check. Keep it secret-free and outside `nea-review`. With the ruleset applied, `GITHUB_TOKEN` cannot push to `main` because GitHub Actions is not a bypass actor.

## Engineering identities (TRANSITION)

**Status: NOT PROVISIONED (CURRENT, 2026-12-10).** No GitHub App, `cei-implementation` environment, NEA or CEI environment secret or variable, OpenAI project or `main` integration ruleset described here exists. CEI jobs (`audit`, `implementation`) and NEA jobs (`independent-review`, `record-independent-review`, `independent-review-failure-diagnostics`) fail closed at their preflight step, before any OpenAI call, token minting or commit status.

**Current source:** CEI uses `cei-implementation`/`CEI_OPENAI_API_KEY`; NEA uses `nea-review`/`NEA_*` only. Pinned App-token action supplies NEA's PR, comment and status access; its read-only `GITHUB_TOKEN` (`actions: read`) reads run evidence. CEI `publish-certification` uses `GITHUB_TOKEN`; the shared `OPENAI_API_KEY` is no longer referenced.

**NEA status contract:** exact live head only, with NEA App token; `success` for adjudicated PASS, `pending` for unadjudicated PASS, `failure` for CHANGES REQUIRED/BLOCKED/unsuccessful review. Run/attempt appears in description and target URL. A new head has no inherited status. Not merge authority.

### Private organization membership adjudication (TRANSITION — candidate)

On trusted main, only OWNER/MEMBER comments qualify. A private owner verified in People on 2026-12-19 appeared as COLLABORATOR on #307. NEA membership access remains unverified; association, profile or repository permission cannot prove membership.

Use [GitHub membership API](https://docs.github.com/en/rest/orgs/members#get-organization-membership-for-a-user). Exact non-app User marker, OWNER/MEMBER/COLLABORATOR association, matching organization and account IDs/logins, active admin/member only. Exclude author/original dispatcher by ID and case-insensitive login on reruns; validated bots only establish author exclusion. Ignore known bot/app markers before human validation. Exactly one eligible comment; personal repository, ambiguous, malformed, inaccessible (403/404), unknown role/state or missing evidence blocks. No membership responses, tokens, rosters, identities, rejection counts/categories in storage/logs; a sole success may imply eligibility.

PASS marker binds repo/PR/head/base/run/attempt/report and attestation digests. Only CRLF normalization; no quotes, extra prose, stale or edited markers. REST/GraphQL identity, author, body, timestamps and unedited history must agree; omitted app provenance blocks pending live validation. Record-only reruns retain artifact/marker. Missing/malformed evidence stays pending; final summary best-effort, not authority. Independent owner resolves ambiguity; dispatcher cannot select markers or ignore failed lookup.

Narrow pinned App token alone publishes pending/failure before separate read-only Members token mint after verified PASS. `GITHUB_TOKEN` reads exact title/run/attempt inventory; ambiguous/incomplete or inherited technical jobs block, explicit record-only evidence required. Listings cannot prove deleted-run history. Prior/pre-rollout success is stale. Members read/installation acceptance requires owner authorization; no other scope, write access or identity disclosure. Review-job permissions, status context, binding, checks, rulesets and human approval unchanged.

Require trusted-main NEA, CI, separate formal approval/adjudication and explicit merge authority; no self-certification. If private membership fails use an old-gate-eligible reviewer or audited owner-authorized recovery, never bypass. After integration/permission acceptance verify fresh artifact, status, effective rules, private active member and synthetic outsider/revoked/author/dispatcher/stale/ambiguous/API denials. Never alter real membership. Missing proof blocks; failed reset can leave stale success for separate owner reconciliation.

**Merge-time enforcement (TRANSITION, unimplemented).** SHA-shared PRs and superseding queued/failed/cancelled runs can leave stale success. Read-only `require_merge_target_and_freshness` binds resolved PR/base/head/open mode, live target/main, successful source run, complete latest inventory and no visible successor. Trusted merge boundary must also authenticate artifact, reverify technical/human approval and CI, enforce protected serialized update, refuse missing evidence. Merged-mode identity requires exact parents/tree; tree mismatch permits only a bound BLOCKED failure. No production, financial or provider authority.

### Deterministic review citations (TRANSITION — candidate)

Consolidates #303 line projection and #307 diagnostics; retain overlapping PRs as history, not separate merges. Mechanically label nonblank base/head Git LF lines, preserving CRLF and incomplete final lines. Raw validation, hashes, scope and report contract govern. Lossless bounded view reconstructed on verify; ambiguous boundaries/oversize block before invocation. No citation repair, truncation, automatic retry or relaxed acceptance. Require separate trusted-main review, integration and fresh trusted-main verification.


**NEA model identity:** `NEA_REVIEW_MODEL` must exactly match a comma-separated `NEA_APPROVED_MODELS` entry: dated snapshot or explicitly reviewed sole ID in `UNDATED_MODEL_IDS` (`gpt-6.2-sol`). No family aliases, `latest` segment or >64 chars. Response model must equal request (`response_model_mismatch`). Undated IDs can change; prefer dated snapshots. Owner records variable changes with first run.

**NEA failure diagnostics:** `NEA BLOCKED [stage/category]` and summary expose only bounded integers, request ID, approved model IDs and allowlisted response enums (unknown `unlisted`). Review/verify writes `failure.json` to bound `nea-review-<run>-<attempt>` artifact; record runs after upload, log/summary only. Preflight reports missing names; unclassified/evidence rejection is generic. Contract diagnostics include allowlisted `CONTRACT_RULES`, entry index/dimension/counts and token usage; no raw report, reference, candidate, free-form error/config or credential. References must be real `<path>:<line>`; blank-only changed file stops at `evidence/changed_path_uncitable`. Contract rejection is not a finding and certifies nothing; every diagnostic blocks.

| Stage                 | Meaning                                             | Categories                                                                                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `configuration`       | Before any API request                              | `approved_models_empty`, `approved_model_id_rejected`, `review_model_not_approved`, `api_key_absent`                                                                                                                                                                                             |
| `evidence`            | Before any API request                              | `bound_evidence_rejected`, `changed_path_uncitable`                                                                                                                                                                                                                                              |
| `transport`           | Request did not reach or return from the API        | `timeout`, `network_unreachable`, `connection_failed`, `redirect_refused`                                                                                                                                                                                                                        |
| `authentication`      | API key or project access refused                   | `api_key_rejected` (401), `access_denied` (403)                                                                                                                                                                                                                                                  |
| `model_invocation`    | API accepted the key but the model did not complete | `model_or_endpoint_not_found` (404), `rate_limited_or_quota_exhausted` (429), `request_rejected` (other 4xx), `provider_unavailable` (5xx), `response_not_completed` (`failed` or `incomplete`, with reason)                                                                                     |
| `response_validation` | A response arrived and was rejected                 | `response_model_mismatch`, `reasoning_effort_mismatch`, `response_id_invalid`, `response_output_item_unexpected`, `response_message_count`, `model_refusal`, `report_not_json`, `report_contract_rejected`, `response_oversized`, `response_evidence_screen_rejected` and other shape categories |

**TARGET: the owner provisions:**

1. GitHub App `neptlium-cei`, installed on `neptliumtech/neptlium` only ("Only select repositories"), no webhook. Repository permissions: Contents read and write (branch writes limited by ruleset to authorized non-`main` branches), Pull requests read and write, Metadata read. TRANSITION: the workflow does not yet use this App; wiring it is separate reviewed work.
2. GitHub App `neptlium-nea`, installed on `neptliumtech/neptlium` only, no webhook. Repository permissions: Commit statuses read and write, Pull requests read, Issues read, Contents read, Metadata read. TRANSITION (candidate): organization Members read only, requested solely by the record job, after separate owner approval. No other added permission.
3. Environment `nea-review` restricted to `main` with required reviewers (owner step 3). Environment secrets `NEA_OPENAI_API_KEY` and `NEA_APP_PRIVATE_KEY` (the `neptlium-nea` private key); environment variables `NEA_APP_ID` (numeric App ID), `NEA_REVIEW_MODEL` and `NEA_APPROVED_MODELS`.
4. Environment `cei-implementation` restricted to `main` (owner step 4). Environment secret `CEI_OPENAI_API_KEY`.
5. `NEA_*` and `CEI_*` values exist only as environment secrets and variables, never at repository or organization level where every job could read them.
6. A dedicated OpenAI project for NEA, separate from the CEI key's project, with a monthly budget. `NEA_OPENAI_API_KEY` is a restricted project key permitting only what `POST /v1/responses` requires. Verify the exact OpenAI permission names when provisioning.
7. After one verified trusted-main NEA run, `nea-01/independent-review` is required on every pull request to `main`, pinned to the `neptlium-nea` App (owner step 9). Path-scoped enforcement would need a separately reviewed mechanism that never leaves unrelated pull requests waiting for a status that will not arrive. Security-sensitive paths that always require NEA review in practice include at minimum `.github/workflows/**` and `scripts/codex/**`.
