# Continuous integration

GitHub Actions is the repository validation authority for pull requests and integrated main revisions. The CI workflow runs on pull requests targeting main, pushes to main, and manual dispatch. Manual release certification must select main and record the exact checked-out SHA. This trigger expansion does not grant deployment authority or replace specialized checks, independent review, or runtime acceptance.

Current specialized workflows:

- **CI** — API, App, Web, shared UI validation and builds.
- **Supabase Auth Source Contract** — enforces Supabase Auth-only source policy.
- **Platform Core Validation** — API and platform-core migration authority checks.
- **Neptlium Product Family Validation** — Treasury, Pay, Docs, Status, Web and shared product hierarchy validation.
- **Web Production Browser QA** — production-build browser QA for Web when relevant paths change.

Web validation in **CI** and **Neptlium Product Family Validation** runs two separate commands: `pnpm --filter @neptlium/web test:node` for architecture/source contracts and `pnpm --filter @neptlium/web test:unit` for executable Vitest coverage. Both must pass. The Web `test` command retains its Node-suite behavior. Playwright remains a separate production-browser gate; Vitest does not replace it or the Next.js build.

A green check proves only the scope that workflow actually executed. Skipped or path-filtered workflows must not be represented as validation of unrelated code.

Main-branch protection should require stable applicable checks only after their exact GitHub check names and skip behavior have been verified. Do not configure required checks in a way that deadlocks documentation-only or path-filtered pull requests.

## Codex engineering runner — CEI-01C candidate

The existing read-only runner passed CEI-01B (run 46500758374). The CEI-01C implementation and validation jobs are TRANSITION until independently reviewed and executed.

Open [Codex Engineering Runner](https://github.com/neptliumtech/neptlium/actions/workflows/codex-engineering.yml), select main, task implementation, an existing authorized target branch, a bounded mission, minutes (15/30/60), and medium or high effort. Never put secrets in inputs. The certification branch must exist first. Existing Capital #192 and Web #191 are supported as candidate targets. Audit tasks smoke and release-gate-01 remain read-only.

Engineering runs have read-only repository permissions and workspace-write sandbox access; the official action proxies API authentication. Validation runs separately without API or Production secrets. Candidate patches are untrusted and must be inspected before sharing or applying. Artifacts expire after seven days. A passing validation does not authorize publication or release.

Decision classes: A inspection; B reversible standard implementation; C sensitive authentication, financial, security or provider changes requiring enhanced validation and independent review; D release through established protected integration and deployment controls; E restricted operations fail closed. The candidate runner does not authorize C/D/E execution or automatic publication. Path filtering is not a semantic security review.

For each mission maintain its PR checkpoint: task ID, objective, acceptance criteria, branch and exact SHA, current stage, verified current versus target state, defects, validation, review, recovery and next action. Resume from the latest reviewed commit, not an expired artifact. Failed or stale validation prevents candidate acceptance. Never force-push or bypass review.

Release eligibility requires exact reviewed and integrated SHA, applicable checks, independent review, build and deployment provenance, canonical domain, runtime and customer acceptance, previous known-good deployment and compatible rollback. Existing release controls remain authoritative; no Vercel or Supabase mutation is performed by this runner.

Global concurrency and bounded job time limit execution, not API spend. No automatic retries. API usage must be reconciled in the OpenAI project usage dashboard. CLI package version pinning, automated publication, browser certification, artifact sanitization and technical release enforcement remain outstanding certification requirements.
