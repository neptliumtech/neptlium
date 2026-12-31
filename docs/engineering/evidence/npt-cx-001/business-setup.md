# NPT-CX-001 Business setup

Baseline `eec52a40d6918759ad269eb3d10593faab9eea37`. The previous Treasury upgrade presented descriptive onboarding and proposed monthly pricing. The authenticated [Business setup route](../../../../apps/app/app/dashboard/treasury-upgrade/page.tsx) now lets customers enter company details and review a saved draft. The former proposed pricing is removed. The standalone Treasury domain remains available.

The [API repository](../../../../apps/api/src/business-setup.ts) binds storage to the authenticated Supabase subject. App Server Actions write to the API server-to-server. Conditional updates protect the current draft from concurrent or stale saves. The [candidate migration](../../../../supabase/migrations/20261215120000_business_setup_drafts.sql) grants draft access to the API service role and grants no access to browser roles. A draft creates no organization, platform owner, membership or financial resource.

| Interaction                                                        | Result                                                                                                            |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Partial save, full reload, validation, review and edit             | PASS in isolated Chromium fixture against the production build.                                                   |
| Second session tries to overwrite a newer draft                    | PASS in Chromium. Reload recovered the newer draft. API concurrency fixture allows one write.                     |
| Independent applicant loads either editor or review                | PASS. No foreign draft appeared in Chromium or API tests.                                                         |
| Browser roles select or update draft SQL                           | PASS. Both operations were denied to authenticated and anon roles in PostgreSQL-compatible PGlite.                |
| Service role persistence                                           | PASS in PGlite. It inserted and updated a draft and lost a stale comparison without replacing the newer revision. |
| Hosted migration, KYB documents, submission, and account readiness | NOT RUN. The migration has been tested locally. Document collection and review remain separate authorized work.   |

The 20 filtered lint, type-check, build and test tasks passed. App passed 212 tests. API passed 322 tests with 13 skips. See [mobile](https://github.com/neptliumtech/neptlium/blob/7562dccb3d4c2ac2537f3c5825d2bd1daaab7a24/docs/engineering/evidence/npt-cx-001/business-setup-mobile.png), [tablet](https://github.com/neptliumtech/neptlium/blob/7562dccb3d4c2ac2537f3c5825d2bd1daaab7a24/docs/engineering/evidence/npt-cx-001/business-setup-tablet.png) and [desktop](https://github.com/neptliumtech/neptlium/blob/7562dccb3d4c2ac2537f3c5825d2bd1daaab7a24/docs/engineering/evidence/npt-cx-001/business-setup-desktop.png).

**Acceptance remains partial.** The next work is private document intake and a governed verification submission workflow. No hosted migration, production change or financial activation was performed.

## Independent review follow-up

The [first static report](https://github.com/neptliumtech/neptlium/actions/runs/49648362954) was BLOCKED against `ba85f7216e881533430a096e72334766d648b1d7`. Revision `b8cb9b28` revokes inherited default table grants before granting the service role only the required operations. Its database test seeds broader defaults and verifies DELETE and TRUNCATE are denied. The API now rejects NUL and invalid Unicode before persistence and treats malformed 2xx storage responses as unavailable. The write remains a server-to-server contract from the App.

All 20 filtered lint, type-check, build and test tasks passed on `b8cb9b28`. App passed 212 tests and API passed 323 with 13 skips. The earlier Chromium captures continue to show the unchanged setup UI. Hosted PostgREST, exact-head independent acceptance and migration deployment remain pending.
