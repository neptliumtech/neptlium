# Deployment

Neptlium applications deploy independently. Repository convergence does not justify manual production deployment by itself.

## Policy

Deploy when runtime code, deployment configuration, a consumed shared runtime package, or established deployment policy requires it. Documentation-only changes must not trigger manual production deployment for ceremony.

Every production deployment should be traceable to a Git commit SHA. Verify the affected application after deployment and distinguish deployment readiness from financial/provider capability readiness.

See [Vercel](VERCEL.md) for the environment-specific project observations.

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

1. For each of the eight projects: Project > Settings > Git: confirm the connected repository is `neptliumtech/neptlium` and the production branch is `main`. Record the current served production deployment ID per domain.
2. For each project: Project > Settings > Environments > Production: turn off auto-assignment of custom production domains so a production build does not move the domain. Confirm the next `main` build appears as an unassigned production deployment.
3. To promote: Project > Deployments > select the deployment built from the gated SHA > Promote. Then resolve the domain to its deployment ID and SHA and repeat the affected probes (for API, `/v1/version` `build_id`).
4. To roll back: Project > Deployments > select the recorded previous deployment > Instant Rollback. Verify the alias and SHA.
5. Supabase dashboard (production project) > Project Settings > Integrations > GitHub: record whether production deploys on push or merge to `main`, and set it to match the authorized migration path above. Reconcile `20261206120000` with PR #225 through review before any further production migration.

### Treasury recovery for NPT-FULL-PRODUCTION-002

At main `849f9350be2f209625bc319d0e4862d90eff8ea3`, production recorded 52 versions. The historical webhook migration recovered from PR #285 head `9cea813028da7c2b55451a4160b715f7074c936d` matches the one stored production statement (22,751 bytes, SHA-256 `d79a76860a84e91489296f0adffdb276783492d20a689bbd5d8e33af63c790f9`). Preserve the PR #225 incident record. Never replay or repair that version in production.

1. Before merge, the release owner must verify Supabase merge behavior and Vercel promotion controls. Hold automatic production changes until independent review, release authorization and the affected mutation pause are confirmed. Verify the exact reviewed SHA, project and rollback plan.
2. Require the read-only preflight below to pass before applying any migration. Confirm the approved database owner is `postgres` for the protected procedures and ticket table. During containment, verify no active challenges or in-flight mutations. Wait out outstanding challenges. Recheck immediately before applying the reviewed Treasury migration from merged main via the approved deployment path. Stop for any unexpected drift.
3. From that checkout, run `node scripts/treasury-release-check.mjs` and execute its complete output with stop-on-error against verified project `udghxwlhztwxvkjaefjh` using a trusted operator with full visibility. Require successful completion, retain sanitized evidence and repeat after any change. The Vercel CI job checks source pins only. It cannot enforce provider promotion settings.
4. Match the Vercel API production candidate SHA to that checkout. Verify authenticated rejection, AAL2 redemption, audit and replay behavior with authorized isolated acceptance identities. Verify alias routing after promotion. Reissue challenges only after acceptance. If any check fails keep mutations paused, forward-fix and repeat. Never restore direct execution. Review historical verified destinations independently before activation.

### Read-only Treasury preflight

Before applying 20261223043639, use `node scripts/treasury-release-check.mjs --before` from a reviewed checkout to generate the historical preflight. It expects only the preceding versions, verifies the recovered statement, rejects partial cutover objects, checks destination RLS and effective write privileges, and detects active challenges and conflicting relation locks. Both modes require stop-on-error and trusted catalog visibility. A successful snapshot cannot guarantee that another writer will not start. Maintain the externally verified pause through migration and postflight. The preflight does not certify legacy function containment. Run the default postflight before reopening traffic.

### Sparse Base observation batches

The worker walks from the confirmation head through every receipt height in a single lease. The maximum depth is 256 blocks. Larger or older batches require operator reconciliation. The worker records `provider_capability_unavailable` through the existing failure path and emits no partial evidence. Do not rely on automatic retries to repair an unsupported span. Keep automation disabled until a durable operator queue and archived-block recovery are verified. Observations do not authorize ledger posting.

### Alchemy completion scope

Migration `20261228160000` follows Treasury authority. It requires the reviewed predecessor body and changes only the Alchemy branch of the fenced completion routine. The environment must be live even for an empty list. The historical webhook migration remains immutable. The before and after checks pin different routine bodies. Test the complete sequence on disposable PostgreSQL only. A successful rehearsal does not authorize a hosted migration, provider activation, merge or release.
