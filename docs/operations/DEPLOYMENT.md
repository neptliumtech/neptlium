# Deployment

Neptlium applications deploy independently. Repository convergence does not justify manual production deployment by itself.

## Policy

Deploy when runtime code, deployment configuration, a consumed shared runtime package, or established deployment policy requires it. Documentation-only changes must not trigger manual production deployment for ceremony.

Every production deployment should be traceable to a Git commit SHA. Verify the affected application after deployment and distinguish deployment readiness from financial/provider capability readiness.

See [Vercel](VERCEL.md) for the environment-specific project observations.

### Automatic deployment branches

Owner decision (2026-12-25): automatic Vercel Git deployments are limited to `main`. Every `apps/*/vercel.json` sets `"git": { "deploymentEnabled": { "**": false, "main": true } }`. Vercel reads this filter from the revision being deployed, so it governs only revisions that contain it unchanged. It is not a project-wide guarantee. A revision without the rule, such as a branch created before this change, is not covered. Neither is a revision that edits the rule, and merging `main` into a branch does not remove a branch-side edit. The `validate-web` required check runs `apps/web/test/vercel-topology.test.mjs`, which detects a revision that drops or edits the rule while that assertion runs intact. The test lives in the candidate's own tree, so a change can edit it too; it is drift detection reviewed with the PR, not an enforcement control independent of the candidate. It also cannot stop a revision deploying from its own branch. The native Preview Branch Tracking control independently disables automatic deployments for branches not assigned to another environment; record configuration and delivered-event evidence separately (see current evidence and owner steps below). Vercel deploys a branch when at least one matching rule is `true`, so `main` stays eligible for Git-triggered production builds. Where a project configures an ignored-build command (Web, App, Admin, Treasury, Pay, Docs and Status), that command can still skip a `main` build. API configures none, by design, so every eligible API revision builds; any dashboard-level ignored-build override is unverified. Build eligibility does not authorize production promotion; domain assignment follows the controlled promotion policy below. Do not add branch-specific `deploymentEnabled` entries in feature PRs. App, Treasury and Pay Previews were observed sharing Production Supabase entries (see [Vercel](VERCEL.md)), so a Preview is not isolated test infrastructure. A Preview needed as release evidence is created deliberately by an authorized operator for the exact SHA, not by a push. App, Admin and Treasury Preview builds, and the API Preview runtime, fail closed unless they target the Dev Supabase project; the API Preview also refuses live provider environments and execution flags (`apps/api/src/config.ts`). Pay's source has no Supabase or API-origin consumer, so its shared entries are unread; do not classify Pay as failing the same guard. App, Admin and Treasury must pass the Dev browser guard at build time; API must pass Dev credentials, explicit Preview origin and provider/execution guards at runtime. Pay is not proof of guarded financial Preview isolation. Web, Docs and Status are public informational surfaces; any integration or data access in a candidate must still be inspected. Do not run authenticated or financial acceptance until the ENV-01 Dev bindings in [Vercel](VERCEL.md) have been verified. A staged production build, made with domain auto-assignment off, runs with Production variables, so it is acceptance evidence only for read-only probes and never for authenticated or state-changing journeys.

## Release and rollback

1. Record the authorized surface, base and candidate SHAs, workspace tests, deployment scope and prerequisites. Confirm affected build and routing configuration in the target project.
2. Verify allowed origins, secret scopes and provider environment by name and scope. Review data compatibility and independently authorize schema changes. Keep Preview isolated from live economic actions.
3. Exercise the exact candidate in Preview using approved test identities and the affected public routes. For auth changes, include valid and invalid sessions, existing-account continuity, tenant denial, logout and recovery. Record evidence before requesting production authorization.
4. After authorized release, resolve the served alias to its deployment and SHA, then repeat the affected probes. Record any unanswered capability gaps.
5. If verification fails, route the incident to the release owner. Confirm the last known good deployment can run against the current schema before an authorized rollback. Use database recovery only through the separately reviewed procedure.

See [incident response](OPERATIONS.md), [database recovery](../../supabase/README.md) and [CI](../engineering/CI.md).

## Controlled production promotion

### Historical observation (2026-12-10)

- The eight surfaces deploy through Vercel Git integration from `main` in projects `neptlium-web`, `neptlium-app`, `neptlium-treasury`, `neptlium-pay`, `neptlium-admin`, `neptlium-api`, `neptlium-docs` and `neptlium-status`. GitHub Pages is not part of the topology; the stray Pages workflow is removed (see [GitHub governance](../engineering/GITHUB_GOVERNANCE.md#workflow-removed-by-this-change)).
- `https://api.neptlium.com/v1/version` reports `build_id` `4ff9b49c`, the PR #189 merge of 2026-11-28, which is 172 commits behind `main` `dbf2c78f`. Production therefore does not follow every `main` commit, and the mechanism that decides what reaches production (auto-assignment, ignored builds, canceled builds or manual promotion) is **unverified**.
- `https://admin.neptlium.com/login` returns 200 and `/dashboard` returns 404.
- GitHub deployment records are stale: the latest `Production – neptlium-api` record is `c2bd256e` (2026-11-16). They are not deployment provenance.
- Vercel project settings (production branch, domain auto-assignment, ignored build step) could not be inspected: no Vercel access was available.
- Supabase production project `udghxwlhztwxvkjaefjh` has GitHub branching linked to git branch `main`; Dev is `ntbaoylcrwkowqqvzkno`. Both record 52 migrations while `main` has 51 migration files. The 52nd, `20261206120000`, belongs to open PR #225 and was applied to production out-of-band, before review and merge.

### CURRENT — founder-authorized Vercel configuration evidence

Configuration inspected in the authenticated Neptliumtech dashboard. Native project settings were changed only with founder authorization: `autoAssignCustomDomains: false` and `previewDeploymentsDisabled: true`. The two switches were independently read back in each project's Production and Preview environment settings; all eight production branches tracked `main`. The dashboard explicitly states that disabling Preview Branch Tracking stops automatic deployments for branches not assigned to another environment, while deliberate CLI/API deployments remain possible. These are configuration observations, not a delivered Git-event test.

| Project | Served custom domain | Active deployment ID | Active Git SHA | Auto-assign production domains | Preview Branch Tracking |
| --- | --- | --- | --- | --- | --- |
| `neptlium-web` | `www.neptlium.com` | `dpl_AqEdD72aaYYT45utdKKLWVBXVGE2` | `ef560ffa78b87972963999472ede9a9924aca71e` | PASS (off) | PASS (off) |
| `neptlium-app` | `app.neptlium.com` | `dpl_CSKHvoL5qa4HoUAVkdKB61d47cny` | `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45` | PASS (off) | PASS (off) |
| `neptlium-admin` | `admin.neptlium.com` | `dpl_97BwZjYvqNApnSwQwJK4UBWQ2gqc` | `59291e398466f588690685b76e1162659eae914a` | PASS (off) | PASS (off) |
| `neptlium-api` | `api.neptlium.com` | `dpl_6f6DNy7AuhqHb4ACqbYsmt3yAWiq` | `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45` | PASS (off) | PASS (off) |
| `neptlium-treasury` | `treasury.neptlium.com` | `dpl_3LxSzfmoAfDoiR8nNp1KFFqNDXnX` | `4ef8e3a9991afe59ccd33112691145009bc960f8` | PASS (off) | PASS (off) |
| `neptlium-pay` | `pay.neptlium.com` | `dpl_8yi7GQaJzkUcrVALQ1JrmVVTPFy7` | `4ef8e3a9991afe59ccd33112691145009bc960f8` | PASS (off) | PASS (off) |
| `neptlium-docs` | `docs.neptlium.com` | `dpl_FQahdkL7gVR9jSEfboHD46yKqZiS` | `4ef8e3a9991afe59ccd33112691145009bc960f8` | PASS (off) | PASS (off) |
| `neptlium-status` | `status.neptlium.com` | `dpl_BeX7RuZWtozWaU1v7aqv2MV413zj` | `4ef8e3a9991afe59ccd33112691145009bc960f8` | PASS (off) | PASS (off) |

All eight listed deployment IDs resolved to READY production deployments from `main` before/after the settings changes; no promotion or deployment was requested. The Web alias in this table is `www.neptlium.com`; apex routing was previously observed redirecting there. Do not change the domain contract in this work.

Remaining evidence:
- **NOT RUN:** delivered non-main Git push skipped by the project control or the revision branch rule. Zero deployments for PR #324 head `4d6289938ab43705adb0b7ade3335e27f7d5554f` is inconclusive on its own. Do not claim event-level enforcement without an authorized delivered-event record.
- **NOT RUN:** next `main` build staged without assigning custom domains. No merge or deployment authorized.
- **BLOCKED:** exact-SHA hosted Dev/Preview financial acceptance until required verified Dev bindings, authorization and suitable deployment exist.
- **PASS (configuration inventory):** Vercel custom-environment list returned zero environments for all eight projects. Team membership listing returned exactly one OWNER, with no additional members; project metadata reported authentication policy `all_except_custom_domains` for each project. That metadata does not establish actual authorization or effective access to any generated URL; automation/service identities and protection bypass are not audited here.
- **OUTSTANDING:** all-project Git-link stable repository-ID confirmation, generated-URL effective protection, and ignored-build override inventory. Web dashboard showed an ignored-build repository override; other projects require individual evidence. Six project links report the former organization name; do not relink on this observation alone.
- Staged **production** builds still use Production environment variables; generated Vercel URLs can expose a staged build before custom-domain promotion. Restrict access and use only authorized read-only probes; never treat them as isolated Dev.

### TARGET

1. **No automatic production promotion.** In every Vercel project, production builds from `main` may run, but custom production domains are not auto-assigned. A human promotes a specific deployment.
2. **Independent surfaces.** Each surface is promoted on its own, only when its gates pass. A green surface never carries another surface with it.
3. **Gates per surface, in order:** CI passed on the exact candidate SHA (the always-running checks in [GitHub governance](../engineering/GITHUB_GOVERNANCE.md#required-status-checks) plus any path-filtered checks that ran); NEA-01 PASS bound to that PR, head and base with independent adjudication; hosted Dev or Preview acceptance of that SHA; migration state confirmed compatible (applied set equals reviewed, merged files); rollback target recorded as the currently served production deployment ID.
4. **Migrations.** Supabase production migrations are applied only through a reviewed, explicitly authorized path from merged `main`, never out-of-band. The `20261206120000` application ahead of PR #225 is the incident this rule prevents: production schema diverged from `main` and from review. Migrations are forward-only; corrections are new reviewed migrations. Whether the Supabase GitHub integration deploys to production on merge must be verified and set by the owner, because it would apply migrations as a side effect of merging.
5. **Rollback.** Vercel Instant Rollback to the recorded previous deployment ID, then verify the served alias resolves to it. Database changes are not rolled back by rewriting migrations; the previous deployment must be compatible with the current schema (forward-compatible migrations).
6. **Record.** For each promotion record surface, project, deployment ID, Git SHA, gates evidence, promoter, time and rollback target in the PR or release record.

### Owner and operator steps (Vercel dashboard)

The two native controls are configured and independently read back, as recorded above. Recheck them before release and report each remaining check as PASS, FAIL, BLOCKED or NOT RUN from actual dashboard evidence.

1. For each of the eight projects: Project > Settings > Git: confirm the connected repository is `neptliumtech/neptlium` and the production branch is `main`. Record the current served production deployment ID per domain. Record whether Settings > Build and Deployment overrides the ignored build step; API's repository configuration declares none.
   Record the branch rule at two separate levels:
   - **Revision level.** In Project > Deployments, record each deployment's trigger (automatic Git push, or deliberate operator/CLI deployment), branch and SHA. For a branch head that carries the rule unchanged, record whether an automatic Git-triggered Preview exists. One is a FAIL. List authorized, deliberately created acceptance deployments separately; they are not branch-policy failures. A missing Preview is **inconclusive** on its own, because an ignored-build skip or an undelivered Git event looks the same. Record a PASS only when Vercel shows the delivered push for that exact SHA as skipped by the branch rule. Even then it shows only that revisions carrying the rule are filtered.
   - **Project level.** Verify Preview > Branch Tracking remains off, check for any custom environment tracking other branches, and record the production branch. The project control is independent of the revision rule for unassigned branches. Configuration verification is distinct from delivered-event verification. If a tracking control is absent, enabled or uncertain, keep automatic branch suppression blocked until resolved.
   Record who can deploy and promote: Team > Members roles, and Project > Settings > Deployment Protection for generated deployment URLs.
2. For each project: Project > Settings > Environments > Production: verify Auto-assign Custom Production Domains remains off. After a separately authorized `main` build, confirm it appears as staged and that the prior custom-domain alias is unchanged. Do not trigger a build solely to make this record green without founder authorization.
3. To promote: Project > Deployments > select the deployment built from the gated SHA > Promote. Then resolve the domain to its deployment ID and SHA and repeat the affected probes (for API, `/v1/version` `build_id`).
4. To roll back: Project > Deployments > select the recorded previous deployment > Instant Rollback. Verify the alias and SHA.
5. Supabase dashboard (production project) > Project Settings > Integrations > GitHub: record whether production deploys on push or merge to `main`, and set it to match the authorized migration path above. Reconcile `20261206120000` with PR #225 through review before any further production migration.

### Exact-SHA Dev or Preview operator acceptance

1. Bind the proposed acceptance record to repository `neptliumtech/neptlium`, PR number, exact candidate head and base SHAs, surface/project and authorized operator. If the candidate head changes, invalidate the evidence. Confirm the target project and environment in the dashboard and verify independent Dev Supabase/provider scope, approved test identities and non-live execution flags using names and scope only. Record the verification without revealing values or credentials.
2. Obtain separate founder authorization for the specific deployment and test scope. With Preview Branch Tracking off, a deliberate operator may create a Preview deployment via the supported Vercel dashboard, API or CLI from the exact candidate revision. Do not enable automatic Branch Tracking to create acceptance evidence. Select the exact commit and the verified Dev/Preview target; never use a production target as an isolation substitute. If the available creation path cannot bind both commit and environment, stop and mark the gate BLOCKED.
3. After deployment, read the deployment details in Vercel: project, unique deployment ID/URL, source repository, full commit SHA, target environment, status and verified Dev binding evidence. Compare the full observed SHA with the requested head; confirm Preview/Dev (not production) and explicit environment identity before testing. A mismatch, missing evidence or unauthorized target is BLOCKED. Do not test it.
4. Run only the authorized, applicable journeys against that unique deployment URL using approved test identities and isolated Dev resources. Preserve test results, deployment ID, exact SHA, verified environment, timestamp, operator and limitations in the PR acceptance record. A public Web staged production deployment, if separately authorized, may provide read-only marketing evidence; it cannot satisfy financial or authenticated Dev/Preview acceptance.
5. If no eligible exact-SHA deployment exists, record hosted acceptance as BLOCKED; do not infer PASS from source tests, a different SHA, a production deployment or missing Preview records. No merge, promotion, database change or live provider operation follows automatically.
