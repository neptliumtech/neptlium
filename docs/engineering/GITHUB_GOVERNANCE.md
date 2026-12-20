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

**NEA status (TRANSITION, not in the initial ruleset).** `nea-01/independent-review` is a commit status posted by the `neptlium-nea` GitHub App (see Engineering identities). It must be added to required checks **only after** NEA has produced a verified trusted-main run whose report and execution provenance were inspected. Adding it earlier blocks every merge, because no run can currently post it. When added, pin it to the NEA App ID (`integration_id`).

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

TRANSITION addition, applied only after a verified trusted-main NEA run (replace `<NEA_APP_ID>` with the numeric `neptlium-nea` App ID):

```text
{ "context": "nea-01/independent-review", "integration_id": <NEA_APP_ID> }
```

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
9. **Require NEA (TRANSITION).** Only after step 5 produced a verified trusted-main NEA run: add the NEA context to the ruleset. Fetch it (`gh api repos/neptliumtech/neptlium/rulesets/<RULESET_ID> > current.json`), append the NEA entry to `required_status_checks`, keep every other field, and `gh api -X PUT repos/neptliumtech/neptlium/rulesets/<RULESET_ID> --input updated.json`. UI: Settings > Rules > Rulesets > `main-integration` > Require status checks to pass > Add checks > `nea-01/independent-review`, source `neptlium-nea`.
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

**CURRENT (source):** CEI jobs run in GitHub environment `cei-implementation` and reference only `secrets.CEI_OPENAI_API_KEY`. NEA jobs run in environment `nea-review`, reference only `NEA_*` secrets and variables, and use a NEA GitHub App installation token minted by `actions/create-github-app-token` (pinned by commit SHA) for all pull request, issue-comment and status access. The shared `secrets.OPENAI_API_KEY` is no longer referenced. CEI publication (`publish-certification`) still uses `GITHUB_TOKEN`; the record job reads its own run's job conclusions with a read-only `GITHUB_TOKEN` (`actions: read`) because the NEA App holds no Actions permission.

**NEA status contract (CURRENT source, not yet executed on trusted main):** `scripts/codex/nea_review.py` re-reads the live PR and refuses to post unless its head equals the reviewed head, then posts commit status context `nea-01/independent-review` on that exact head SHA with the NEA App token: `success` only for a PASS with verified independent adjudication, `pending` for an unadjudicated PASS, `failure` for CHANGES REQUIRED, BLOCKED or an unsuccessful review run. The description is bound to the source review run and attempt; `target_url` links to that run attempt. A new push produces a head with no status.

### Private organization membership adjudication (TRANSITION — candidate)

The trusted-main gate currently recognizes only the comment's `OWNER` or `MEMBER` association. On 2026-12-19, the organization People view confirmed a private owner while the exact PR #307 comment REST record returned `COLLABORATOR`. That is a concrete eligibility mismatch; the actual NEA installation-token response was not inspected. A repository collaborator permission, public profile, or comment label alone does not prove current organization membership.

The candidate uses [Get organization membership for a user](https://docs.github.com/en/rest/orgs/members#get-organization-membership-for-a-user) through the existing NEA App installation token. Only an exact marker from a GitHub User (not an app-authored comment), with an eligible association of OWNER, MEMBER or COLLABORATOR, is considered. The repository owner determines the organization in the endpoint. The response must match both the organization name and immutable organization ID from the exact PR base repository owner, and the reviewer account ID and login from the comment, with role `admin` or `member` and state `active`. A repository owned by a personal account cannot satisfy this organization gate. Both the PR author and original workflow dispatcher are excluded by numeric ID and case-insensitive login (see [GitHub Actions default variables](https://docs.github.com/en/actions/reference/workflows-and-actions/variables)); a rerun does not change the original dispatcher. GitHub App bot authors are accepted only as validated identities for author exclusion (including their `[bot]` suffix); bots and app-authored comments cannot adjudicate. Exactly one eligible comment is still required, and missing, malformed or inaccessible evidence fails closed. In particular, a 404/403 or other failed membership lookup cannot be treated as successful verification, even alongside another candidate comment. Missing/unknown membership state or role is malformed evidence, even when another candidate approval is valid. No raw membership response, token, roster or identity is stored in the report or emitted in diagnostics. Public rejection is generic: no membership-derived categories or counts. A public success can nevertheless reveal eligibility when correlated with a sole visible approval comment; do not treat private membership as guaranteed secret from such inference. For a valid technical PASS the human must post the complete canonical body shown in the verified pending-job summary, with exact repository, PR, reviewed commit, original base, source run, source attempt, report SHA-256 and canonical attestation SHA-256; quoted markers, appended prose, stale runs and prior attempts cannot approve. Normalize CRLF only, and require unedited comment evidence: equal REST creation/update timestamps and matching GraphQL IssueComment identity, author, body, timestamps and no edit metadata/history. A missing field, inaccessible API, edit or mismatch blocks; create a new comment rather than edit. A record-only rerun consumes the same source artifact and marker. Missing or malformed evidence remains pending, and an output failure cannot promote the status. If multiple exact markers include an ambiguous lookup, stay blocked; never let the dispatcher select a preferred approval or ignore the failed lookup. Resolve the ambiguity through independent owner review rather than bypass.

The pinned token action supports `permission-members: read`. Before requesting it, the record job uses the original narrower status-writing installation token to verify bound evidence and publish pending/failure on the exact live PR head. A subsequent Members token mint failure therefore cannot leave an earlier success current if this reset completed. Mint a separate read-only Members token only after verified technical PASS; it cannot write statuses. The narrower installation token alone writes statuses, including failures; GITHUB_TOKEN reads bounded workflow run metadata. Every publication verifies the exact public dispatch title, latest workflow run sequence for that target and absence of a superseding technical attempt. Incomplete inventory or ambiguous evidence blocks; record-only reruns retain the original attempt only if no later exact review exists. Old pre-rollout workflow revisions and any earlier success are not current evidence. Check the new trusted revision and exact status independently. The review job retains its existing narrower token permissions. This is an organization-level read permission (not just a repository permission), and its grant and installation acceptance are separate owner-controlled security changes. Do not expand the installation's repository scope, request Members write, disclose private membership, or grant any new status-writing actor. The existing status context, exact binding, checks, rulesets and independent human sign-off remain unchanged.

Before integration, complete the existing trusted-main independent technical review, required CI, formal independent human approval, exact adjudication and explicit merge authorization. The candidate cannot certify itself using its own changed gate. If the old gate cannot verify the current private reviewer, an independent eligible reviewer that the old gate can actually verify (not the PR author or dispatcher) or an explicitly authorized, independently audited governance recovery is needed; never bypass or disable required checks merely to install the candidate. After authorized integration and owner acceptance of the precise read permission, inspect a fresh trusted-main run and verify both an active private member and rejection of an outside collaborator, revoked member, author, dispatcher, stale marker and ambiguous/failed API response. Use isolated synthetic fixtures for negative cases; do not manipulate real membership to manufacture evidence. Owner approval and installation acceptance must precede rollout. Verify the new run's actual evidence, latest exact-head status, and effective required-check/branch rules; a failed workflow alone does not prove merge protection. If even the narrower token, evidence retrieval or pending publication fails, an older success may remain visible: do not authorize integration from it; an eligible owner must independently reconcile the exact current run/status under the existing protections before any merge. A missing permission or failed runtime verification leaves the gate blocked. A SHA-scoped commit status is diagnostic only for merge authorization: two PRs can share a head, and a failed or cancelled superseding run can leave an earlier success visible. Before an authorized merge, an independent enforcement boundary must revalidate repository, PR, base, head, open mode, exact artifact and freshest technical attempt; an unavailable or stale result blocks. This merge-time enforcement remains unimplemented. Merged-mode evidence additionally requires matching merge and reviewed-head trees, not merely matching parents. No production, financial or provider capability is authorized by this change.

### Deterministic review citations (TRANSITION — candidate)

Consolidates #303's tested request-only line-number projection and #307's sanitized rejection diagnostics with the private-membership changes; the separate PRs are retained as historical evidence and must not be merged independently over this overlapping candidate. Every non-blank source line in each exact base/head snapshot has a mechanical Git LF line label, including CRLF and incomplete final lines. Raw line validation, original hashes, scope and report requirements remain authoritative. The numbered view is lossless, size-bounded and reconstructed at verification; unsupported line boundaries or oversized evidence block before model invocation. No citation repair, truncation, automatic retry or acceptance relaxation is permitted. The change has no authority until separately reviewed, integrated and verified by a fresh trusted-main run. The existing trusted-main runner must still assess this candidate; its own new code cannot self-certify.

**NEA model identity (CURRENT source).** `NEA_REVIEW_MODEL` must appear exactly in the comma-separated `NEA_APPROVED_MODELS`. Each entry must be a dated snapshot (for example `gpt-6.2-2026-11-20`) or an undated ID listed in `UNDATED_MODEL_IDS` in `scripts/codex/nea_review.py`. That set holds only IDs that OpenAI publishes as the model's sole identifier, currently `gpt-6.2-sol`; adding one is a reviewed change to that file. Family aliases such as `gpt-6.2`, any ID with a `latest` segment, and IDs longer than 64 characters are refused. The Responses API `model` field must equal the requested ID exactly, so a resolved or substituted model fails closed with `response_model_mismatch`. An undated ID is not an immutable revision: OpenAI may update the model behind it, so prefer a dated snapshot once one is published. Changing either variable is an owner decision recorded with the run that first uses it.

**NEA failure diagnostics (CURRENT source).** When `nea_review.py` rejects a run with a classified failure it prints `NEA BLOCKED [stage/category]` with typed details and adds the same to the step summary. In the `independent-review` job (the review step and `--verify`) it also writes `failure.json` beside the bound evidence, which that job uploads as `nea-review-<run>-<attempt>`. `--record` runs after that upload, so its diagnostic appears only in its log and summary. Preflight prints the missing configuration names instead, and other rejections, including evidence collection, still print the generic `NEA BLOCKED: trusted evidence or execution validation failed`. Details are integers (HTTP status, token counts), `x-request-id`, approvable model IDs, and OpenAI `error.code`, `error.type`, `error.param` (first segment), incomplete reason, status and output item type taken from fixed lists, with any other value reported as `unlisted`. Free-form configuration values, API error messages, model report text, references, candidate content and credentials are never reported; the reportable values are integers, `x-request-id`, approvable model IDs (including the configured review model on a mismatch) and fixed enumerations, including a report's outcome and coverage dimension. A `report_contract_rejected` failure also names the report contract rule the model's report broke as `contract_rule` (one of `CONTRACT_RULES`, for example `scope_mismatch`, `coverage_reference_policy_file` or `blocked_basis_missing`), with the entry index, dimension, entry counts and token usage; the report itself is never retained or reported. The reviewer instructions state the report contract `validate()` enforces, including the `<path>:<line>` reference form. A changed path with no non-blank line in either revision cannot be cited, so the review stops before any request with `evidence/changed_path_uncitable`. A contract rejection is not a finding about the candidate and certifies nothing. No diagnostic certifies anything: every category leaves the review BLOCKED.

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
