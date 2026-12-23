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

### Deterministic review citations (candidate)

The review request presents every non-blank changed-file source line with a trusted, mechanically generated line label. The numbered view is a lossless, bounded request-only projection of the exact raw base/head snapshots; blank lines remain uncitable. The rendering uses Git LF line coordinates (including CRLF and incomplete final lines) and blocks before model invocation if those boundaries differ from the unchanged raw-line validator. The existing report format, exact raw-line validation, evidence and coverage requirements, outcome rules, independent human adjudication and release gates are unchanged. The verifier reconstructs the same request from the bound original snapshots. Missing or fabricated citations still reject the full report, and oversized numbered evidence blocks before model invocation; no truncation, automatic citation repair, or automatic retry is permitted. This is a candidate until accepted on trusted main and verified on a fresh exact-revision review.

### Artemis wallet TEST evidence

For changes to the wallet TEST ownership migration, the trusted-main NEA
collector reads fixed supporting paths from both requested Git revisions.
Unchanged supporting source must match byte-for-byte and is digested inside
the review context. Changed files remain in the normal review inventory.

A repository-scoped read token queries GitHub for the open PR merge ref,
both merge parents and tree, and bounded PR workflow and attempt-job metadata
for CI and Platform Core Validation. A receipt includes only the configured
wallet jobs and exact repository, PR, base and head revisions and refs. It limits
each workflow/run or attempt/job inventory to two pages and records retrieval
failure or incomplete pagination as unavailable. All wallet metadata reads
share a 20-request and 45-second budget, including the final PR reread.
The reread reserves one request and five seconds and uses the NEA App token.
Other calls use the workflow token. Both transports cap response bytes and
share the deadline through subprocess cleanup. A missing merge SHA is
unavailable for an open PR. Candidate-head metadata collection continues
without a synthetic merge, and the reserved reread still checks repository
identities, PR number and state, and both exact refs and revisions. An explicit job attempt
mismatch is excluded. When GitHub omits the redundant attempt field, the
attempt-scoped endpoint and remaining job identifiers bind the metadata.
GitHub-reported conclusions describe metadata only. Both candidate-head and
synthetic-merge labels leave checkout and execution unverified. The receipt
compares workflow source only between the named base and candidate head.
It makes no claim about the workflow definition in a synthetic tree or the
definition executed by a run. A mismatched workflow ID or qualified path
marks that run unavailable. Other observations still require the final PR
reread. The collector never downloads artifacts or logs. Test execution, deployed grants, and host-side privileges
each require their own evidence. The existing status, attestation, and human
adjudication gates remain in force.

This wallet-specific receipt does not supersede the Stripe Onramp evidence
proposal in [#299](https://github.com/neptliumtech/neptlium/pull/299). Wallet
ownership and Stripe Onramp have separate dependency and check inventories.
Both proposals change the shared NEA collector, workflow, and tests. If either
integrates, update the other against trusted main and independently review its
combined candidate before integration. Wallet observations confer no Onramp or
hosted acceptance.

The exact-head fixture in `scripts/codex/fixtures/wallet_306_actions_subset.json`
contains selected GitHub API metadata from [CI run 50945476229](https://github.com/neptliumtech/neptlium/actions/runs/50945476229)
and [Platform Core run 50945476513](https://github.com/neptliumtech/neptlium/actions/runs/50945476513),
both attempt 1, for PR #306 head `7bc0114e090c121e90998cc5f0014ac3320e1d3f`
and recorded base `a8976fa78ec4a520cb86bcaeb9e61bc4e713ac4b`. The retained
fields cover exact run, PR association, workflow, and wallet job metadata.
The offline replay substitutes disposable Git revisions for positive tests
and exercises the same collector, request reconstruction, and verifier.
The exact PR, merge-ref, and merge-commit identity responses are retained as
a separate sanitized target fixture and replayed without replacing their SHAs.
The live merge ref had a different base parent, so the collector quarantines
its synthetic provenance and retains only correctly bound candidate metadata
after the final PR reread. The fixture provides no positive evidence of live
combined checkout or execution.

An absent synthetic merge may appear while the candidate head stays fixed.
The final reread accepts that transition for candidate-head metadata and makes
no new merge claim. A retained synthetic merge must still match exactly.
The attestation separately records wallet metadata as available, partial,
or unavailable for the candidate head and independently for the retained
synthetic merge. Job observations for one revision never satisfy the other.
Availability describes whether metadata was collected, regardless of the
reported job conclusion. The existing evidence-complete field describes completion of
the bound static review packet and response. Neither field certifies execution.

A disposable integration of #320 `5cf7e8b7711351425b03146ec29c943bc4610499`
and #299 `d0c167d0371b97a32a5f40d281dc4e33972726e0` found conflicts in the
shared runner workflow, CI documentation, and source collector. Resolving
them with separate wallet and Onramp context and the existing Onramp checks
intact produced tree `73fe9ff761e97dcb401a713aabab2f3395c67595`, which
passed 142 offline tests and the runner self-test. The result is integration
evidence for those revisions and carries no acceptance or merge authority.
