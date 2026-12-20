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

## REA → Serena → CEI: bounded Web remediation candidate (Issue #312)

After this candidate has been independently accepted and integrated, dispatch the existing
Codex Engineering Runner on **main** with task `rea-web-remediation`, leaving mission empty.
The target selector is ignored for this task. The audit job fetches six fixed public
corporate Web routes and checks repeated title branding; REA 7.0.0 statically parses two
selected public Next.js bundles. Serena 2.1.0 locates the shared metadata producer and
references in the exact trusted source. No fetched site text enters a model prompt.
Live deployment source SHA is not assumed: the report retains observed digests, and
the source defect must be reproduced separately.

A separate credential-free audit producer transfers bounded JSON to a fresh authenticated
verifier. REA parses only trusted-fetched bundles in a network-disabled, read-only
container. The fresh verifier independently fetches the fixed routes and confirms the live
symptom and static source contract before CEI starts within the same run.
The runner fails closed on stale main, malformed receipts, incomplete PR coverage,
replay/rerun, missing evidence or mismatched source. Existing candidate overlap prevents
duplicate work. Only a validated candidate record from the same successful trusted-main workflow and
source SHA and finding suppresses retries, within GitHub's seven-day artifact retention window.
The verifier requires the exact successful first validation attempt and bounded artifact ZIP,
checks the archive and manifest digests, and reconstructs the recorded Git tree. Failed, stale,
malformed and audit-only receipts do not suppress recovery. PR inventory binds before/after
revisions and rechecks main after scanning. For an actionable finding,
CEI can generate only the registered exact metadata correction and trusted regression fixture.
Other changes are rejected, including alternate code within those paths.
Artifact integrity and scope are rechecked from trusted source before validation. Locked
base dependencies are prepared without running scripts, then candidate code runs in a
digest-pinned non-root Docker container without network, runner credentials or control
files. Each command mounts immutable source, dependency executables and config with
fresh writable output/cache locations. Git-aware tests receive separate synthetic root
commits containing exactly the baseline or candidate tree, without runner history,
remotes, hooks, credentials or writable Git metadata. A trusted process reads only bounded, non-following
prerendered HTML output and compares full titles on five affected and two unaffected routes.
The exact named regression must fail with its registered assertion on the original baseline
and pass on the candidate. A full hosted fixture rehearsal runs without model credentials;
a trusted-main live handoff remains a separate acceptance obligation.
No publication, merge, financial operation, remote database change or deployment is
authorized. Independent NEA review and existing release gates remain authoritative.

This first adapter is intentionally limited to one registered, reversible corporate Web
finding; it does not accept arbitrary report text or infer permission from REA output.
Initial audit dispatch is manual, but the handoff after audit completion is event-driven
rather than polling. Hosted end-to-end certification requires accepted trusted-main
execution. Add other audited finding classes only through reviewed, separately scoped
adapters.
