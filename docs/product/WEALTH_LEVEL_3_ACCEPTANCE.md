# Wealth Level 3 acceptance

This draft brings the existing Wealth shell, account entry, core workspaces, settings, records and research branches onto one candidate. Neptlium Wealth is the individual product name proposed in [#239](https://github.com/neptliumtech/neptlium/pull/239). The Capital domain, account identifiers and financial authority stay governed by [CAPITAL.md](CAPITAL.md) and [ACCOUNT_BOUNDARIES.md](ACCOUNT_BOUNDARIES.md). The public Web release and provider incident have separate acceptance.

## Provenance and boundaries

The initial integration base was `71c921c349d8637081f420c4bcb96e0e97b156de`. The candidate includes the updated remote base `dbf2c78faf5a437a5b3abf7209f33fe5c2795074`. The pull request records the exact head and check runs.

| Source | Reviewed head | Scope carried forward |
| --- | --- | --- |
| [#239](https://github.com/neptliumtech/neptlium/pull/239) | `e31fd8f41ac39eb57314484797be35d022f70154` | Product naming and hierarchy through #241 |
| [#241](https://github.com/neptliumtech/neptlium/pull/241) | `507d758547561ba0b674db95355775f9df991946` | Navigation, workspace and shared shell |
| [#246](https://github.com/neptliumtech/neptlium/pull/246) | `a219ea6410b86aac51c5e88bc5a4c66356ae5d8b` | Account entry, recovery forms and onboarding composition |
| [#247](https://github.com/neptliumtech/neptlium/pull/247) | `712fd9ee9a57d81ce57393dc8396a9c058da7b86` | Core Wealth workspaces |
| [#248](https://github.com/neptliumtech/neptlium/pull/248) | `7eccc0d8eedec9acfadd024dd5201cc2647b008d` | Settings family and governed restricted states |
| [#250](https://github.com/neptliumtech/neptlium/pull/250) | `8771167b2357a9b3d19c3e8dfeba78d4609c4343` | Selected App recovery, paused setup, sign-out and browser-header corrections |
| [#255](https://github.com/neptliumtech/neptlium/pull/255) | `eb3081555e97b712ab3ff1f60441197f77cdccea` | Records, safe deep links, notifications and signed document-link handling |
| [#256](https://github.com/neptliumtech/neptlium/pull/256) | `40207e6d092d6ee76b6b8b94c220e1bc7707e9e0` | Research availability and error classification |

The pull request has no API source, database schema, provider integration or live capability changes. The App reads the shared paused-enrollment policy before displaying consent or accepting App-side setup writes. Approval of account agreements and coordinated enforcement at direct API enrollment endpoints remain required before enabling customer enrollment. Supabase Auth owns sessions, the API owns projections and tenant authorization, and the ledger owns financial truth.

The latest base added a [GitHub Pages deployment workflow](https://github.com/neptliumtech/neptlium/commit/dbf2c78faf5a437a5b3abf7209f33fe5c2795074). Its first [run](https://github.com/neptliumtech/neptlium/actions/runs/47979633875) failed. The owner must reconcile this workflow with [Vercel deployment authority](../operations/VERCEL.md) before authorizing release.

## Verification

| Criterion | Result | Evidence |
| --- | --- | --- |
| App production build and lint | PASS | Next.js production build with TypeScript and a local-only Auth/API configuration. ESLint passed. |
| App contract tests | PASS | 254 Node tests, including server-side onboarding closure, route coverage and semantic token validation. |
| API contract regression | PASS | API TypeScript build and 320 Node test cases passed. Thirteen environment-dependent cases were skipped. |
| Shared hierarchy and public Web regression | PASS | Product hierarchy validation, Web production build, 119 Web Node tests and 26 Vitest cases. |
| Recovery rendering | PASS | 36 Playwright cases across nine widths and four appearance combinations. Each exercises client navigation to recovery, direct loading, repeated invalid links, form validation, keyboard focus and hydration diagnostics. |
| Isolated browser authentication | PASS | Genuine registration, email confirmation, password sign-in, password recovery, reused-link rejection, protected reload, account identity, separate local sessions session refresh after the fixture access token expired, and sign-out. Application records came from a local HTTP fixture. |
| Email verification accessibility | PASS | Four actual local registration transitions into the verification screen. Button text contrast was at least 7.87:1 in the tested default, hover, active and focused states. Keyboard focus was visible and the targeted axe runs reported zero violations. Disabled and busy contrast were outside this sample. |
| Browser security header baseline | PASS | The local production server returned CSP frame/object/base restrictions, frame denial, MIME protection, referrer policy and permissions policy. Full production security and hosted dependency compatibility still require acceptance. |
| New customer enrollment | BLOCKED | Account agreements are under review. The App shows a paused state and does not request acceptance. Direct API routes require consistent release policy before enrollment can open. |
| Hosted Dev App/API verification | BLOCKED | Vercel returned no App Preview bindings for this branch. Supabase Dev reported 50 migrations and latest version `20261021200000`. The approved API revision, schema compatibility and end-to-end isolation require verification inside the protected environment. |
| MFA and hosted cross-tenant isolation | BLOCKED | The candidate renders a restricted two-step verification state. It has no governed customer enrollment or sign-in challenge. Hosted tenant, storage and issuer isolation require controlled Dev accounts and organizations. |
| Production security and traffic release | BLOCKED | Hosted assertions, legal approval, independent acceptance, deployment governance and owner authorization remain required. |

Run the recovery matrix using the existing Playwright harness from `apps/web` with `NEPTLIUM_APP_QA_URL` set to the authorized App test origin.

```sh
pnpm exec playwright test tests/e2e/app-recovery.spec.ts --project=desktop-1440
```

Browser captures use synthetic account data from disposable Auth and the local fixture. [Dashboard](evidence/wealth-level-3/dashboard.png) · [Email verification](evidence/wealth-level-3/email-verification.png) · [Password recovery](evidence/wealth-level-3/password-recovery.png) · [Setup paused](evidence/wealth-level-3/setup-paused.png)

## Deployment and independent review

Vercel lists the current READY Wealth production rollback candidate `dpl_CSKHvoL5qa4HoUAVkdKB61d47cny` at `4ff9b49c9bb735b52dcc44af194f6190d0fe2d45`. Reconfirm the active alias before a separately authorized promotion or rollback. Since the candidate changes App presentation and workflow guards, an authorized rollout can restore the verified prior App alias while retaining API and schema revisions. The prior App must be evaluated against enrollment policy before any rollback.

The [protected Preview operator contract](../operations/VERCEL.md#env-013b-protected-preview-operator-actions) governs access. Configure only the candidate branch with its Dev Supabase URL and publishable key, protected Dev API URL and approved server-side API protection credential. Verify exact App and API provenance, authorized Dev account and tenant separation, source and storage access, and rehearsal of rollback. Keep financial execution disabled.

Blacksmith provides independent acceptance. NEA runs on the trusted base against the exact PR head. The owner or designated NEA administrator manages the two review secrets and three review variables in `nea-review`. Legal approval and the owner’s production release authorization are separate decisions.
