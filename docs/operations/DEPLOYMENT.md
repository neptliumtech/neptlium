# Deployment

Neptlium applications deploy independently. Repository convergence does not justify manual production deployment by itself.

## Policy

Deploy when runtime code, deployment configuration, a consumed shared runtime package, or established deployment policy requires it. Documentation-only changes must not trigger manual production deployment for ceremony.

Every production deployment should be traceable to a Git commit SHA. Verify the affected application after deployment and distinguish deployment readiness from financial/provider capability readiness.

See [Vercel](VERCEL.md) for the environment-specific project observations.

### Automatic deployment branches

Owner decision (2026-12-25): automatic Vercel Git deployments are limited to `main`. Every `apps/*/vercel.json` sets `"git": { "deploymentEnabled": { "**": false, "main": true } }`. Vercel reads this filter from the revision being deployed, so it governs only revisions that contain it unchanged. It is not a project-wide guarantee. A revision without the rule, such as a branch created before this change, is not covered. Neither is a revision that edits the rule, and merging `main` into a branch does not remove a branch-side edit. The `validate-web` required check runs `apps/web/test/vercel-topology.test.mjs`, which detects a revision that drops or edits the rule while that assertion runs intact. The test lives in the candidate's own tree, so a change can edit it too; it is drift detection reviewed with the PR, not an enforcement control independent of the candidate. It also cannot stop a revision deploying from its own branch. Treat the policy as enforced for a project only after the owner records project-level evidence in Vercel (see Owner steps below). Vercel deploys a branch when at least one matching rule is `true`, so `main` stays eligible for Git-triggered production builds. Where a project configures an ignored-build command (Web, App, Admin, Treasury, Pay, Docs and Status), that command can still skip a `main` build. API configures none, by design, so every eligible API revision builds; any dashboard-level ignored-build override is unverified. Build eligibility does not authorize production promotion; domain assignment follows the controlled promotion policy below. Do not add branch-specific `deploymentEnabled` entries in feature PRs. App, Treasury and Pay Previews were observed sharing Production Supabase entries (see [Vercel](VERCEL.md)), so a Preview is not isolated test infrastructure. A Preview needed as release evidence is created deliberately by an authorized operator for the exact SHA, not by a push. App, Admin and Treasury Preview builds, and the API Preview runtime, fail closed unless they target the Dev Supabase project; the API Preview also refuses live provider environments and execution flags (`apps/api/src/config.ts`). Pay's source has no Supabase or API-origin consumer, so its shared entries are unread. With the shared entries above, such a Preview fails rather than reaching Production data, and it stays unusable for acceptance until the ENV-01 Dev bindings in [Vercel](VERCEL.md) are in place. A staged production build, made with domain auto-assignment off, runs with Production variables, so it is acceptance evidence only for read-only probes and never for authenticated or state-changing journeys.

## Release and rollback

1. Record the authorized surface, base and candidate SHAs, workspace tests, deployment scope and prerequisites. Confirm affected build and routing configuration in the target project.
2. Verify allowed origins, secret scopes and provider environment by name and scope. Review data compatibility and independently authorize schema changes. Keep Preview isolated from live economic actions.
3. Exercise the exact candidate in Preview using approved test identities and the affected public routes. For auth changes, include valid and invalid sessions, existing-account continuity, tenant denial, logout and recovery. Record evidence before requesting production authorization.
4. After authorized release, resolve the served alias to its deployment and SHA, then repeat the affected probes. Record any unanswered capability gaps.
5. If verification fails, route the incident to the release owner. Confirm the last known good deployment can run against the current schema before an authorized rollback. Use database recovery only through the separately reviewed procedure.

See [incident response](OPERATIONS.md), [database recovery](../../supabase/README.md) and [CI](../engineering/CI.md).

## Controlled production promotion

### CURRENT (observed 2026-12-10)

- The eight surfaces deploy through Vercel Git integration from `main` in projects `neptlium-web`, `neptlium-app`, `neptlium-treasury`, `neptlium-pay`, `neptlium-admin`, `neptlium-api`, `neptlium-docs` and `neptlium-status`. GitHub Pages is not part of the topology; the stray Pages workflow is removed (see [GitHub governance](../engineering/GITHUB_GOVERNANCE.md#workflow-removed-by-this-change)).
- `https://api.neptlium.com/v1/version` reports `build_id` `4ff9b49c`, the PR #189 merge of 2026-11-28, which is 172 commits behind `main` `dbf2c78f`. Production therefore does not follow every `main` commit, and the mechanism that decides what reaches production (auto-assignment, ignored builds, canceled builds or manual promotion) is **unverified**.
- `https://admin.neptlium.com/login` returns 200 and `/dashboard` returns 404.
- GitHub deployment records are stale: the latest `Production – neptlium-api` record is `c2bd256e` (2026-11-16). They are not deployment provenance.
- Vercel project settings (production branch, domain auto-assignment, ignored build step) could not be inspected: no Vercel access was available.
- Supabase production project `udghxwlhztwxvkjaefjh` has GitHub branching linked to git branch `main`; Dev is `ntbaoylcrwkowqqvzkno`. Both record 52 migrations while `main` has 51 migration files. The 52nd, `20261206120000`, belongs to open PR #225 and was applied to production out-of-band, before review and merge.

### TARGET

1. **No automatic production promotion.** In every Vercel project, production builds from `main` may run, but custom production domains are not auto-assigned. A human promotes a specific deployment.
2. **Independent surfaces.** Each surface is promoted on its own, only when its gates pass. A green surface never carries another surface with it.
3. **Gates per surface, in order:** CI passed on the exact candidate SHA (the always-running checks in [GitHub governance](../engineering/GITHUB_GOVERNANCE.md#required-status-checks) plus any path-filtered checks that ran); NEA-01 PASS bound to that PR, head and base with independent adjudication; hosted Dev or Preview acceptance of that SHA; migration state confirmed compatible (applied set equals reviewed, merged files); rollback target recorded as the currently served production deployment ID.
4. **Migrations.** Supabase production migrations are applied only through a reviewed, explicitly authorized path from merged `main`, never out-of-band. The `20261206120000` application ahead of PR #225 is the incident this rule prevents: production schema diverged from `main` and from review. Migrations are forward-only; corrections are new reviewed migrations. Whether the Supabase GitHub integration deploys to production on merge must be verified and set by the owner, because it would apply migrations as a side effect of merging.
5. **Rollback.** Vercel Instant Rollback to the recorded previous deployment ID, then verify the served alias resolves to it. Database changes are not rolled back by rewriting migrations; the previous deployment must be compatible with the current schema (forward-compatible migrations).
6. **Record.** For each promotion record surface, project, deployment ID, Git SHA, gates evidence, promoter, time and rollback target in the PR or release record.

### Owner steps (Vercel dashboard, not verified by agents)

No Vercel access was available, so these are UI steps for the owner. Report each as PASS, FAIL, BLOCKED or NOT RUN from dashboard evidence.

1. For each of the eight projects: Project > Settings > Git: confirm the connected repository is `neptliumtech/neptlium` and the production branch is `main`. Record the current served production deployment ID per domain. Record whether Settings > Build and Deployment overrides the ignored build step; API's repository configuration declares none.
   Record the branch rule at two separate levels:
   - **Revision level.** In Project > Deployments, record each deployment's trigger (automatic Git push, or deliberate operator/CLI deployment), branch and SHA. For a branch head that carries the rule unchanged, record whether an automatic Git-triggered Preview exists. One is a FAIL. List authorized, deliberately created acceptance deployments separately; they are not branch-policy failures. A missing Preview is **inconclusive** on its own, because an ignored-build skip or an undelivered Git event looks the same. Record a PASS only when Vercel shows the delivered push for that exact SHA as skipped by the branch rule. Even then it shows only that revisions carrying the rule are filtered.
   - **Project level.** Record any project setting that suppresses non-`main` Git deployments independently of the deployed revision's `vercel.json`, with its evidence. If none exists, record the policy as **not enforced project-wide**: a revision without the rule can still deploy automatically from its branch.
   Record who can deploy and promote: Team > Members roles, and Project > Settings > Deployment Protection for generated deployment URLs.
2. For each project: Project > Settings > Environments > Production: turn off auto-assignment of custom production domains so a production build does not move the domain. Confirm the next `main` build appears as an unassigned production deployment.
3. To promote: Project > Deployments > select the deployment built from the gated SHA > Promote. Then resolve the domain to its deployment ID and SHA and repeat the affected probes (for API, `/v1/version` `build_id`).
4. To roll back: Project > Deployments > select the recorded previous deployment > Instant Rollback. Verify the alias and SHA.
5. Supabase dashboard (production project) > Project Settings > Integrations > GitHub: record whether production deploys on push or merge to `main`, and set it to match the authorized migration path above. Reconcile `20261206120000` with PR #225 through review before any further production migration.
