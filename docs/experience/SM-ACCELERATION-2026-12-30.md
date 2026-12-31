# NPT-SM-ACCELERATION-003 — evidence checkpoint 2026-12-30

Implementation candidate: PR #349, descended from PR #345 (historical head 06d33db38793e0fdac98a433718c86af6436db6a, already merged before this run). No merge or deployment performed by this run.

## Exact-head evidence, before this change
PR #349 head eb44d34805524b625b544af37b641451b187795a. Four validation jobs stopped at merge-base diff check due to trailing whitespace in site-footer.tsx. Product family failed the generator check because the retired status workspace was still in the icon distribution list. Browser QA failed ten homepage editorial tests (five viewports, both appearances) because compact capability cards omitted required figures. Vercel integration contracts passed. Proof skipped; no independent approval. Historical PR #345 Proof failed, and job log retrieval returned 404; PR description preserves prior evidence.

Remediation: keep the generator deterministic for seven extant workspaces (63 assets, previously 64); remove trailing whitespace; retain real responsive conceptual artwork in compact capability cards, using narrower source sizing and constrained aspect ratios. Do not waive the browser acceptance checks. Reuse existing asset manifests and responsive derivatives, no new dependencies.

## Benchmark reference observations (public pages read 2026-12-30)
| Reference | Observed pattern | Acceptance target (not a measured result) |
|---|---|---|
| https://www.circle.com/usdc | Product positioning, partner and developer actions | Clear product boundaries and developer paths |
| https://www.fidelity.com/ | Account and trade navigation, research and support | Discoverable distinct Portfolio and research journeys |
| https://www.apple.com/ | Product-first sections and learn/shop actions | Clear hierarchy, purposeful imagery and action labels |
| https://stripe.com/ | Products, solutions, developers and resources | Discoverable product and integration pathways |
| https://mercury.com/ | Business and personal segmentation, product detail and comparisons | Audience clarity and factually bounded comparison |
| https://www.blackrock.com/us/individual | Investor segmentation and audience switching | Distinct professional and individual content |
| https://www.ubs.com/us/en.html | Client and institutional service navigation | Explicit institutional planning and inquiry boundaries |
| https://www.revolut.com/en-US/ | Personal/business tabs, contextual product actions | Audience-specific acquisition, no implied financial availability |
| https://vercel.com/ | Platform and resource organization, demo and documentation actions | Developer navigation and credible technical content |

These are text/content observations, not visual, accessibility, performance or commercial parity measurements. No provider affiliation or equivalence is asserted. Existing browser route-inventory and semantic-tree tests must run against the new candidate. Independently review actual artifacts and compare like-for-like measurements before certification.

WEB-BUILD-01–04 remain open. Do not activate finance, merge, deploy or change production. Preserve the historical failed reports and source assets.
