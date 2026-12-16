# Continuous integration

GitHub Actions is the repository validation authority for pull requests and integrated main revisions. The CI workflow runs on pull requests targeting main, pushes to main, and manual dispatch. Manual release certification must select main and record the exact checked-out SHA. This trigger expansion does not grant deployment authority or replace specialized checks, independent review, or runtime acceptance.

Current specialized workflows:

- **CI**: API, App, Admin and Web validation and builds, shared UI and lib checks, and PostgreSQL authorization contracts.
- **Authentication Cutover Guard Contract** (`retired-auth-contract`): enforces Supabase Auth-only source policy.
- **Platform Core Validation**: API and platform-core migration authority checks.
- **Neptlium Product Family Validation** — Treasury, Pay, Docs, Status, Web and shared product hierarchy validation.
- **Web Production Browser QA** — production-build browser QA for Web when relevant paths change.

Web validation in **CI** and **Neptlium Product Family Validation** runs two separate commands: `pnpm --filter @neptlium/web test:node` for architecture/source contracts and `pnpm --filter @neptlium/web test:unit` for executable Vitest coverage. Both must pass. The Web `test` command retains its Node-suite behavior. Playwright remains a separate production-browser gate; Vitest does not replace it or the Next.js build.

A green check proves only the scope that workflow actually executed. Skipped or path-filtered workflows must not be represented as validation of unrelated code.

Main-branch protection should require stable applicable checks only after their exact GitHub check names and skip behavior have been verified. Do not configure required checks in a way that deadlocks documentation-only or path-filtered pull requests. The verified always-running check list, its exclusions and the target ruleset are in [GitHub governance](GITHUB_GOVERNANCE.md#required-status-checks).

## Runner policy

**CURRENT (verified 2026-12-10 against `main` `dbf2c78f`):** 24 jobs across 10 workflows run on Blacksmith runners (`blacksmith-4vcpu-ubuntu-2604`, or `blacksmith-4vcpu-ubuntu-2404` for `codex-engineering.yml`, `cei-security-tests.yml` and `isolated-rls-proof.yml`). They were migrated in commit `1dbb63b8` (2026-12-03). The only remaining GitHub-hosted job is `rea` in `rea-connectivity.yml` (`ubuntu-24.04`, `workflow_dispatch` only). The GitHub Pages starter `nextjs.yml` (`ubuntu-latest`) is removed by the governance change that adds this section; see [GitHub governance](GITHUB_GOVERNANCE.md#workflow-removed-by-this-change).

Open pull requests: PR #245 moves `rea-connectivity.yml` to `blacksmith-4vcpu-ubuntu-2404` (one line). Draft PR #223 reverts all 24 jobs to GitHub-hosted runners and conflicts with `main` on `codex-engineering.yml` and with PRs #185 and #250.

**TARGET (recommended, owner decision):** every job runs on Blacksmith. Accept PR #245 and close draft PR #223. New workflows use a Blacksmith runner label and `useblacksmith/checkout`. The runner label is not a security boundary: secret scoping, environment restrictions and permissions apply unchanged.

## Dependency-aware validation matrix

Verified from workflow source at `dbf2c78f`. "Always" means the job runs on every pull request to `main`; "path" means a path filter can skip it. Jobs are named as GitHub check contexts.

### Applications

| Application          | Always-running job(s)                                       | typecheck  | lint       | test                               | build                                  | Path-filtered extras                                                                                                      |
| -------------------- | ----------------------------------------------------------- | ---------- | ---------- | ---------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `@neptlium/web`      | CI `validate-web`; Product Family `validate-product-family` | Yes (both) | Yes (both) | `test:node` and `test:unit` (both) | Yes (both)                             | Web Production Browser QA `Local production browser QA`; Web Semantic Surface QA `semantic-surfaces`; Vercel CI contracts |
| `@neptlium/app`      | CI `validate-app`                                           | Yes        | Yes        | Yes                                | Yes                                    | Web Production Browser QA builds and serves App; Vercel CI contracts                                                      |
| `@neptlium/treasury` | Product Family `validate-product-family`                    | Yes        | Yes        | Yes                                | Yes                                    | Vercel CI contracts                                                                                                       |
| `@neptlium/pay`      | Product Family `validate-product-family`                    | Yes        | Yes        | Yes                                | Yes                                    | Vercel CI contracts                                                                                                       |
| `@neptlium/admin`    | CI `validate-admin`                                         | Yes        | Yes        | Yes                                | Yes (placeholder public configuration) | Vercel CI contracts                                                                                                       |
| `@neptlium/api`      | CI `validate-stripe-ingress`                                | Yes        | Yes        | Yes (`test` runs `build` first)    | `vercel-build`                         | Platform Core Validation `validate`; Vercel CI contracts                                                                  |
| `@neptlium/docs`     | Product Family `validate-product-family`                    | Yes        | Yes        | Yes                                | Yes                                    | Vercel CI contracts                                                                                                       |
| `@neptlium/status`   | Product Family `validate-product-family`                    | Yes        | Yes        | Yes                                | Yes                                    | Vercel CI contracts                                                                                                       |

Every application has an always-running job covering typecheck, lint, test and build. Database authorization contracts run separately in CI `validate-canonical-balances`, `validate-profile-authority` and `validate-legacy-browser-authority`.

### Shared packages

Consumers are taken from each application's `package.json` and actual `@neptlium/*` imports (`@neptlium/config` through `tsconfig.json` `extends`).

| Package                   | Direct checks today                                                                       | Consumers                                                               | Jobs that must run when it changes                                                                                                                    | CURRENT coverage                          |
| ------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `@neptlium/ui`            | typecheck and lint in `validate-web`; typecheck in Vercel CI `Shared UI typecheck` (path) | admin, app, docs, pay, status, treasury, web, `@neptlium/design-system` | `validate-admin`, `validate-app`, `validate-web`, Product Family `validate-product-family`; Web Production Browser QA (triggered by `packages/ui/**`) | Met: all always-running consumer jobs run |
| `@neptlium/types`         | typecheck and lint in Product Family `validate-product-family`                            | admin, app, docs, pay, status, treasury, `@neptlium/ui`                 | `validate-admin`, `validate-app`, `validate-web` (through ui), Product Family `validate-product-family`                                               | Met                                       |
| `@neptlium/lib`           | typecheck in `validate-app`; **lint not run**                                             | admin, app, treasury                                                    | `validate-admin`, `validate-app`, Product Family `validate-product-family`                                                                            | Consumers met; package lint gap           |
| `@neptlium/design-system` | **none** (its typecheck and lint scripts are not run)                                     | admin, app                                                              | `validate-admin`, `validate-app`                                                                                                                      | Consumers met; package checks gap         |
| `@neptlium/config`        | **none** (its lint script is not run)                                                     | admin, api, app (`tsconfig.json`)                                       | `validate-admin`, `validate-app`, `validate-stripe-ingress`                                                                                           | Consumers met; package lint gap           |

Dependency completeness is CURRENT only because every consumer job is always-running: each pull request, including documentation-only ones, runs all of them.

### TARGET gaps (not implemented)

1. Run `@neptlium/design-system` typecheck, `@neptlium/lib` lint and `@neptlium/config` lint in an always-running job.
2. Shared package `build` scripts (`ui`, `types`, `lib`) are not run directly; consumers compile their sources. Decide whether package builds are a contract and gate them if so.
3. Root `format:check` (Prettier) is not run by any workflow.
4. Web is built and tested twice per pull request (CI `validate-web` and Product Family `validate-product-family`). Remove the duplicate only together with a required-check update.
5. Product Family `validate-product-family` validates five applications serially in one job, so the first failure hides the rest. Split per application with unique check names, then update the ruleset.
6. Resolved: the Product Family job publishes `validate-product-family`, so it no longer shares the `validate` context with Platform Core Validation and the Codex runner.
7. Affected-graph selection (for example a Turborepo filter against the merge base) may replace run-everything only if every required check still reports a result on every pull request, so skipped work never leaves a required check missing.
8. Stale push triggers remain on `product/neptlium-treasury-hierarchy` (Product Family), `feat/platform-core-v0.2-rebased` (Platform Core), `feat/cei-01c-governed-runner` (CEI security tests) and `release/final-platform-reconciliation` (Authentication Cutover Guard Contract).

## Codex engineering runner: CEI-01C candidate

The existing read-only runner passed CEI-01B (run 46500758374). The CEI-01C implementation and validation jobs are TRANSITION until independently reviewed and executed.

Open [Codex Engineering Runner](https://github.com/neptliumtech/neptlium/actions/workflows/codex-engineering.yml), select main, task implementation, an existing authorized target branch, a bounded mission, minutes (15/30/60), and medium or high effort. Never put secrets in inputs. The certification branch must exist first. Existing Capital #192 and Web #191 are supported as candidate targets. Audit tasks smoke and release-gate-01 remain read-only.

Engineering runs have read-only repository permissions and workspace-write sandbox access; the official action proxies API authentication. Validation runs separately without API or Production secrets. Candidate patches are untrusted and must be inspected before sharing or applying. Artifacts expire after seven days. A passing validation does not authorize publication or release.

Decision classes: A inspection; B reversible standard implementation; C sensitive authentication, financial, security or provider changes requiring enhanced validation and independent review; D release through established protected integration and deployment controls; E restricted operations fail closed. The candidate runner does not authorize C/D/E execution or automatic publication. Path filtering is not a semantic security review.

For each mission maintain its PR checkpoint: task ID, objective, acceptance criteria, branch and exact SHA, current stage, verified current versus target state, defects, validation, review, recovery and next action. Resume from the latest reviewed commit, not an expired artifact. Failed or stale validation prevents candidate acceptance. Never force-push or bypass review.

Release eligibility requires exact reviewed and integrated SHA, applicable checks, independent review, build and deployment provenance, canonical domain, runtime and customer acceptance, previous known-good deployment and compatible rollback. Existing release controls remain authoritative; no Vercel or Supabase mutation is performed by this runner.

Global concurrency and bounded job time limit execution, not API spend. No automatic retries. API usage must be reconciled in the OpenAI project usage dashboard. CLI package version pinning, automated publication, browser certification, artifact sanitization and technical release enforcement remain outstanding certification requirements.

## Neptlium Engineering Assurance (NEA-01)

Independent technical review remains mandatory regardless of formal GitHub approval rules. Use the existing Codex Engineering Runner independent-review task from trusted main with exact PR number, head and base SHA. The reviewer is a separate read-only execution context with high reasoning effort, no production credentials, candidate execution, source mutation or deployment authority. Treat candidate instructions as untrusted. Review artifacts bind repository, PR, head, base, diff digest, run and attempt; record actual model identity from execution evidence, reviewed scope, severity, findings, corrections, residual risks and PASS / CHANGES REQUIRED / BLOCKED. A changed head or base invalidates review. Inspect actual report and execution provenance before integration; workflow success alone is insufficient. Preserve applicable checks and branch protections, combined-main validation, runtime acceptance and rollback. This mechanism is a candidate until trusted-main execution is verified. No automatic release or review self-attestation.

## NEA-02 — bounded Onramp evidence expansion (candidate)

The trusted-main independent-review workflow remains tool-free and read-only.
NEA-02 expands the review packet for the dedicated Onramp sandbox admission
boundary; it does not change the meaning of independent acceptance, authorize
a merge, or permit any financial execution.

- The trusted policy in `scripts/codex/nea_review.py` selects a fixed dependency
  allowlist from either changed Onramp anchors or shared routing, build and ingress dependencies.
  Rename detection is disabled for both diff and inventory, retaining old and new paths. Unchanged source, build definitions,
  and CI definitions are read from both exact Git revisions and accepted only
  when the screened texts agree and match an explicitly reviewed SHA-256 content pin.
  Owners must inspect the actual pinned files for disclosure suitability before
  accepting this policy; pattern screening alone is not approval. New or altered
  supporting content fails closed until separately reviewed. Unchanged absent
  anchors are represented explicitly. Changed dependencies remain in the mandatory
  changed-file inventory. No candidate-supplied dependency paths, secrets,
  arbitrary directory traversal, execution, or unbounded file collection.
- The diff is parsed by Git using `git apply --numstat`, with no patch applied.
  The unchanged snapshots and CI observations stay inside the existing
  bounded, digest-bound context; references, mandatory changed-path coverage,
  high-effort tool-free review, report validation and the separate human
  adjudication contract remain intact.
- The collection step alone receives the workflow's read-only Actions token.
  For the Onramp boundary it queries the existing CI `validate-stripe-ingress`
  and Platform Core `validate` jobs, requiring the same repository, PR,
  base, head, unchanged workflow definition, exact workflow run and attempt,
  and unique completed successful allowlisted typecheck, lint, test, build and
  migration/legacy contract steps. The checkout SHA must come from the exact
  allowlisted job's checkout-step timestamp interval, before any candidate command;
  the GitHub commit API must confirm the requested PR parents and an identical
  reviewed head tree. The job head must match the PR head or that verified
  checkout SHA. The pinned workflow definition at both parents and the identical
  merge tree constrain the expected PR workflow. Logs are read transiently by
  the collector only; no logs or arbitrary API content are disclosed. The job-log
  request alone uses `gh api --allow-escape-sequences` on a runner supporting the
  flag, with stdout captured in memory and stderr discarded. Escape-bearing
  provenance is not normalized into valid evidence; unsupported retrieval remains
  unavailable and fails closed. The receipt
  retains fixed identifiers, checkout revision/tree, definition hash, step names
  and observation state. Merged review mode also requires identical merge/head
  trees when validating the commit and publishing status. A missing, changed, ambiguous, pending,
  skipped, unavailable or failed result is never success; an Onramp PASS
  requires both exact observations to succeed. Candidate-executed CI remains
  corroborating evidence, not a second independent reviewer.
- No hosted billing, database, Stripe, Alchemy or Vercel credentials are
  supplied to the reviewer. A static PASS does not certify hosted behavior,
  waive unresolved risks, replace an eligible non-author approval, or
  authorize migration, deployment, feature flags, ledger entries or release.

### NPT-ONRAMP-001 Dev acceptance after independent source review

The following evidence remains a distinct, independently inspected operator
acceptance record, bound to the exact PR head, original base, approved review
artifact, target environment and deployment ID. Do not add credentials,
raw customer payloads, client secrets, KYC, card data, or privileged request
headers to a review artifact. Missing evidence is BLOCKED.

1. Verify candidate acceptance, non-author human owner, current Dev project
   identity and migration history, migration SHA-256 and reviewed recovery
   procedure. Apply only the explicit Dev-only migration; verify effective
   role grants, append-only RPC and duplicate/conflicting replay behavior.
   Confirm canonical production migration inventory is unchanged.
2. Verify isolated Preview bindings and standard Vercel target, authenticated
   application origin, explicit sandbox-only feature state, deployment
   revision/build identity, and existing billing-route/non-production denial
   tests. Keep webhook admission disabled until these preconditions are independently
   accepted. A designated non-author Dev owner must explicitly authorize a bounded,
   time-limited acceptance window with only the isolated Sandbox account and
   Dev inbox, no ledger/settlement authority and immediate rollback available.
   Authorization of this temporary test is not authorization of ongoing admission.
3. Verify a dedicated Stripe Sandbox snapshot destination for
   `crypto.onramp_session.updated`, its exact Preview callback URL and signing
   key provenance. Verify callback reachability without broadly removing
   Preview protection or exposing bypass credentials. Verify a real signed
   sandbox delivery, response code, redacted inbox receipt, session/event
   identities, permitted subscription/billing route isolation, an ordinary
   retry and a conflicting replay. Verify no canonical ledger/balance changes.
   Disable admission again immediately after the test window, including on failure;
   record the disabled state and remove or disable the temporary destination
   if the callback cannot safely remain configured.
4. Capture immutable references to the build, reviewed migration checksum,
   redacted provider delivery and receipt evidence, test results and
   non-author acceptance decision. Reverify exact revision, role access,
   scope and environment before any separate decision for ongoing enablement. If evidence is missing or a
   candidate changes, stop. Production and settlement remain out of scope.

This workflow change must itself be independently accepted and authorized
before it is used from trusted main. It cannot certify itself from its PR branch.
