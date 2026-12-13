# Neptlium — 35-minute focused production-readiness path

**Classification:** execution runbook; not a promise of production activation or an approval to bypass security. **Baseline:** `neptliumtech/neptlium:main` @ `eec52a40d6918759ad269eb3d10593faab9eea37` verified 2026-12-13. Existing eight product surfaces, financial API authority, Supabase Auth, and separate provider controls remain authoritative.

## Best achievable narrow milestone

A credible short-cycle outcome is **one read-only, already-implemented public Web or Status journey validated end-to-end and released only if pre-existing production authorization, required checks and deployment access already exist**. Do **not** attempt to launch live deposits, withdrawals, payments, investment settlement, treasury operations, custody, membership billing, or unfinished provider activation from a 35-minute time box. Those require independently accepted financial controls and environment evidence.

The default execution target should be **non-financial Web/Status**: load the existing canonical application, verify actual HTTP behavior, critical navigation, mobile and desktop layout, accessibility and deployment/source traceability. Record honest unavailable capabilities as unavailable, not as simulated success. If production approval or an eligible human reviewer is absent, finish with a verified **release candidate and BLOCKED deployment**, not an unauthorized production action.

## Timed gate sequence — time-boxed plan, not a guaranteed finish

| Time box | Work | Evidence and stop condition |
| --- | --- | --- |
| 0–5 minutes | Confirm `origin/main` SHA, exact PR head, existing production deployment SHA, selected Web/Status route and approved release scope. | If any is unknown, label BLOCKED; do not infer live status from GitHub CI. |
| 5–12 minutes | Confirm locked dependencies, existing CI, CodeQL, Auth Cutover Guard, Product Family Validation and latest failed runs. | Do not waive failed, stale, or skipped required checks. |
| 12–20 minutes | Execute safe smoke flows against authorized nonproduction preview: entry page, navigation, sign-in affordance without accessing private accounts, keyboard, responsive viewport and error route. | Store real Playwright/axe logs/screenshots; no fixture claimed to prove production identity. |
| 20–27 minutes | Prepare deployment provenance: immutable commit/build ID, environment segregation, readonly route behavior, fallback/revert target and operational owner. | If Vercel production release permissions/approval are missing, no deploy. |
| 27–32 minutes | Obtain required independent human acceptance and authoritative release decision; verify CODEOWNERS and active GitHub rulesets. | No self-approval, reviewer impersonation, or forced merge. |
| 32–35 minutes | If **all** gates and release approval pass, deploy through existing controlled release process and verify runtime source SHA/URLs. Otherwise issue an exact-revision release-candidate report and blocked reasons. | Do not confuse green CI with production. |

## What is verified now

- PR #277 and PR #278 were merged externally; main is currently `eec52a40d6918759ad269eb3d10593faab9eea37`.
- Artemy metadata-only reporting is active on main, but the PR review rulesets still lack required human approval and required status checks. GitHub Copilot review does not establish Codex auto-review.
- Neither `.github/CODEOWNERS`, root `CODEOWNERS` nor `docs/CODEOWNERS` was found. `neptliumlabs` and `Mfoxdavid` both have admin access, but their being separate real human reviewers is **not** demonstrated.
- The safety-only [Artemy protection blueprint](protection-blueprint.json) is not a GitHub ruleset. This PR has no credentials or calls that mutate GitHub settings.
- Browser performance, current production route inventory, deployed migrations and approved release operator are **NOT VERIFIED** by this document.

## Specific human governance setup required before sensitive release

1. Designate an independent natural-person security/financial code owner with write access; explicitly verify independence from the implementer and latest pusher.
2. Commit a real `.github/CODEOWNERS` only after identifying the reviewer. The pattern blueprint is not an installed CODEOWNERS file.
3. Use [Neptlium GitHub rulesets](https://github.com/neptliumtech/neptlium/settings/rules) to require a PR, minimum one human approval, stale approval dismissal, last-push approval, code-owner review and real always-on CI/CodeQL checks. Preserve all existing rulesets.
4. In [Codex automatic Code Review](https://chatgpt.com/codex/cloud/settings/code-review), enable eligible reviews and verify the exact bot identity, draft behavior and repeat review on commit updates. Set `ARTEMY_CODEX_LOGIN` only after observing actual review identity.
5. Exercise routine and sensitive synthetic PRs. Verify GitHub itself rejects an unapproved sensitive merge—not merely that Artemy emits `BLOCKED`.

GitHub docs distinguish Copilot AI review from qualifying human approvals. Reviews from code owners are only enforced after a valid base-branch CODEOWNERS and branch ruleset exist. Never treat a second personal account as independent solely based on its username.

## Build/release path after governance

**Milestone 1 — Public utility:** production-verified Web and Status, mobile navigation, accessible UX and truthful health labels. **Milestone 2 — Authenticated read-only Capital:** Supabase Auth session, API-owned balance/transaction retrieval, deny unauthorized resource access and display UNKNOWN instead of zero when unverified. **Milestone 3 — Financial write controls:** complete and independently review FIN-ART-01/ledger migrations, provider ingress, idempotency, replay, recovery and reconciliation on nonproduction. **Milestone 4 — Authorized money movement:** separately authorize providers, financial execution, regulated obligations and runtime deployment. Never imply that Milestones 2–4 can all be completed in a 35-minute cycle.

**Current disposition:** conditional production-readiness plan only. Existing product code remains unchanged by this proposal. No merge, Vercel deployment, Supabase migration, provider mutation, financial transaction or permission change is authorized.

## Verified Vercel production source drift — stop before promotion

Vercel project `neptlium-web` (ID `prj_isOU9yVNCcubt6N8pwOF14TVMDir`) reported `live=false` and a latest READY deployment with no production target. Its production deployment history contains an earlier READY release from **`Neptliumforge/neptlium`** at commit `ef560ffa78b87972963999472ede9a9924aca71e`, while the later production-target attempt from the same old GitHub organization was **CANCELED**. Vercel project `neptlium-status` (ID `prj_8vb0eGiS3pvAQ2xhIOL7UeaRijMZ`) likewise reported `live=false`; latest production-target attempts are **CANCELED**, with older READY source revisions from `Neptliumforge/neptlium`. The latest canonical GitHub main verified in this investigation is `eec52a40d6918759ad269eb3d10593faab9eea37` in `neptliumtech/neptlium`.

**Do not equate any previous Vercel READY deployment with the desired current production source or assume live custom-domain routing.** These observations are deployment *metadata*, not tested HTTP responses, ownership of deployed aliases, or proof that the old deployment currently serves customers. Historical deployment metadata mentions the retired Clerk era, while current Neptlium doctrine requires **Supabase Auth only**. Resolve project Git integration, root directory, environment segregation, custom-domain aliases, production source/target and human release authority **before** promoting any new build. Do not promote the old Clerk-auth release as a shortcut.

**New actionable gate:** owner verifies that each relevant Vercel project is connected to the canonical `neptliumtech/neptlium` repository at the correct root and records the actual immutable production deployment ID and SHA; until then record `PRODUCTION SOURCE DRIFT — BLOCKED`. This work is not a deployment authorization.
