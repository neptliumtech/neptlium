# Governance application, Vercel access and organization migration

Status: **PROPOSAL, pending executive action.** Nothing in this document has been applied. Evidence date: 2026-12-02.

## 1. GitHub governance application

[code]smith's GitHub credential cannot change repository administration settings. Updating ruleset `25505655` returned `HTTP 403 Resource not accessible by integration`. A repository admin (`Mfoxdavid`, `luzecheva` or `Neptliumlabs`) must apply the settings below. [code]smith can then verify them read-only.

### Ruleset

Replace the rules of the existing `main-governance` ruleset (`25505655`) with `main-ruleset.proposed.json`, keeping `bypass_actors` empty:

```sh
gh api -X PUT repos/neptliumtech/neptlium/rulesets/25505655 --input main-ruleset.proposed.json
```

| Requirement | Rule |
| --- | --- |
| Applicable CI passes | `required_status_checks` for the 8 jobs that run on every PR, from GitHub Actions only (`integration_id` 15368) |
| Exact head SHA | `strict_required_status_checks_policy`, `dismiss_stale_reviews_on_push`, `require_last_push_approval` |
| Independent human approval, no self-approval | `required_approving_review_count: 1`. GitHub never counts an author's own approval. `require_last_push_approval` also excludes whoever pushed last. |
| No agent bypass | `bypass_actors: []` applies the rules to admins and Apps too |

Path-filtered jobs (`Shared UI typecheck`, `Vercel project integration contracts`, `security-tests`, `validate-legacy-browser-authority`) are not required. They report only when their paths change, and a required check that never reports blocks merge. Making them required needs an aggregate job, which is P4 CI work.

**Reviewer availability.** [code]smith publishes through `Mfoxdavid`, so `Mfoxdavid` cannot approve [code]smith's PRs. `luzecheva` is the only other human admin. Until `neptlium-cei` exists, every agent PR needs `luzecheva` (or another added reviewer) to approve.

**Verification [code]smith runs after application:**
- `gh api repos/neptliumtech/neptlium/rules/branches/main` must list `pull_request` and `required_status_checks`.
- An open PR must show `mergeStateStatus: BLOCKED` until a non-author approves.

### Production environments

| Setting | Value |
| --- | --- |
| Environments | `Production – neptlium-{admin,api,app,docs,pay,status,treasury,web}` |
| Required reviewers | `Mfoxdavid`, `luzecheva`, with `prevent_self_review: true` |
| Deployment branches | Custom policy: `main` only |

```sh
for p in admin api app docs pay status treasury web; do
  gh api -X PUT "repos/neptliumtech/neptlium/environments/Production%20%E2%80%93%20neptlium-$p" --input - <<'JSON'
{"prevent_self_review":true,"reviewers":[{"type":"User","id":320706949},{"type":"User","id":359478864}],"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}
JSON
  gh api -X POST "repos/neptliumtech/neptlium/environments/Production%20%E2%80%93%20neptlium-$p/deployment-branch-policies" -f name=main -f type=branch
done
```

**These rules do not gate Vercel.** These environments are records that Vercel's Git integration writes. No workflow references them (`environment:` appears in no workflow on `main`). GitHub environment reviewers gate only Actions jobs, so Vercel keeps deploying production on every merge to `main`. A real production release gate needs the Vercel change in section 2.

## 2. Vercel least-privilege access

The current state could not be verified, because [code]smith has no Vercel access.

| Need | Minimum role | Holder |
| --- | --- | --- |
| Deployment, domain and build visibility in Neptlium One | Team **Viewer** (or Project Viewer on each `neptlium-*` project where the plan supports project roles) | Dedicated machine user `neptlium-ops-read`; token stored server-side in `apps/api` as `VERCEL_READ_TOKEN` |
| Promote and instant rollback after an Admin approval | **Developer** with the "Full Production Deployment" extended permission (Enterprise). On Pro, the narrowest role that can promote and roll back is **Member**. | Dedicated machine user `neptlium-ops-release`; token stored server-side only, used solely by the approval executor |
| Environment variables, domains, team settings, billing | Not needed | Stays with human Owners |

Vercel tokens carry the creating user's role and cannot be narrowed further. Separate machine users are therefore the only way to separate read access from release access.

**Release gate.** To make production releases require authorization, turn off automatic assignment of production domains on each project. Merges then create staged production deployments that go live only when promoted. This is a provider configuration change and needs separate authorization.

**Also needed:**
- Admin production Supabase variables.
- A Dev-bound Preview environment. Today, App and Treasury Preview use the production Supabase URL (`docs/operations/VERCEL.md`).

## 3. Supabase and Vercel organization migration assessment

**CURRENT:**
- Both Supabase projects sit in Supabase organization `Neptliumforge` (`leyxxuhcalbcsmiiviqa`), the only organization visible to the connector.
- The Vercel team is unverified.
- A third Supabase project, `ayrgojoiprxyijeshika`, appears in `.mcp.json` and in an older runbook. It is not in `Neptliumforge`, and its status is unknown.

| Area | Supabase project transfer | Vercel project transfer |
| --- | --- | --- |
| Ownership | Requester must be Owner of the source organization and at least Member of the target | Owner of both teams |
| Project identifiers | Project ref, URL and API keys are unchanged | Project ID and deployments move with the project |
| Billing | Usage up to the transfer is billed to the source; after it, to the target. Target plan must support the features in use (branching needs Pro). | Moves to the target team plan |
| Domains | Not applicable (the `supabase.co` ref is unchanged) | Domains and aliases move; DNS is unchanged |
| Secrets | Database and JWT secrets are unchanged. Organization-scoped access tokens must be reissued (including the token behind this session's Supabase connector). | Environment variables are copied, except `env` and `build.env` in `vercel.json` |
| Integrations | **The GitHub connection must be removed before transfer**, then reconnected; production is linked to `main` today. Log drains and project-scoped roles must be removed first. | Marketplace integrations, including any Supabase integration, need reinstalling or transferring |
| Deployment connections | Git link re-established after transfer; confirm the "Deploy to production" setting at that time | Git repository connection moves; confirm the production branch is `main` |
| Authentication | Supabase Auth users, MFA factors and sessions are unchanged | Deployment protection settings move |
| Rollback | A project can be transferred back by the same process | A project can be transferred back by the same process |

Sequence, each step separately authorized:

1. Create or confirm the target organization and team, owned by the company account with company billing.
2. Transfer Dev first.
3. Disconnect the production GitHub link and transfer production in a quiet window.
4. Reconnect GitHub with "Deploy to production" set deliberately.
5. Reissue tokens.
6. Transfer Vercel projects one at a time, starting with `neptlium-status` and `neptlium-docs`.

Risk: transfer requires removing the production GitHub connection, so do not combine it with any pending migration merge, including #219.
