# NPT-CX-001 membership catalogue

Baseline `eec52a40d6918759ad269eb3d10593faab9eea37`. Main lacked a membership experience in the authenticated App. Public Pricing stated that public prices had not been established. This change recovers the shared catalogue from #258 and adapts the authenticated comparison from #244. Both surfaces use one annual USD catalogue. Individual plan reviews show the selected price and availability. Institutional review links to existing support.

| Route or interaction                                 | Evidence                                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Settings → Membership → plan review → comparison     | PASS in Chromium against the production App build at mobile, tablet and desktop widths. The fixture exercised all five plans.  |
| Invalid plan query                                   | PASS. The comparison remains available with guidance to choose a plan.                                                         |
| App and public annual prices                         | PASS. All five prices match the catalogue contract and the rendered public Pricing page.                                       |
| Purchase availability                                | PASS. Plan reviews expose no purchase or enrollment action.                                                                    |
| Account membership, billing history and entitlements | NOT RUN. The current account view reports unavailable membership evidence and does not infer a tier from legacy subscriptions. |

The filtered App and Web commands completed 23 tasks covering lint, type checking, source tests and production builds. App passed 213 tests. Web passed 119 source tests and 26 Vitest tests.

Rendered evidence at `a4952588849a55c941f09d747f205304545aaf10` includes [mobile](https://github.com/neptliumtech/neptlium/blob/a4952588849a55c941f09d747f205304545aaf10/docs/engineering/evidence/npt-cx-001/membership-mobile.png), [tablet](https://github.com/neptliumtech/neptlium/blob/a4952588849a55c941f09d747f205304545aaf10/docs/engineering/evidence/npt-cx-001/membership-tablet.png), [desktop](https://github.com/neptliumtech/neptlium/blob/a4952588849a55c941f09d747f205304545aaf10/docs/engineering/evidence/npt-cx-001/membership-desktop.png) and [public Pricing](https://github.com/neptliumtech/neptlium/blob/a4952588849a55c941f09d747f205304545aaf10/docs/engineering/evidence/npt-cx-001/membership-public-pricing.png). No billing or entitlements were activated. Approved benefit schedules, authorized per-owner grants, billing history and provider-backed upgrades remain open. Production verification is pending.
