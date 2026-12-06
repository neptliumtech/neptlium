# Public website direction — implementation and evidence record
Date: 2026-12-06. Scope: apps/web, public content and owning design/product documentation. Integration base inspected: origin/main 163ba765; starting local candidate 5e52bbc2 (NXN identity and first navigation reconciliation).

This is an implementation record, not a second design authority. Follow [Web contract](../AGENTS.md), [design authority](../../../docs/experience/DESIGN_SYSTEM.md) and [asset authority](../../../docs/experience/ASSETS.md).

## Discovery and disposition

| Area | Observed baseline | Disposition |
| --- | --- | --- |
| Architecture | Next.js App Router, shared @neptlium/ui tokens/theme, static Web, separate App/Treasury/auth ownership | Retain framework, routes and boundaries |
| Identity | Owner reference 1000030759.png traced in ASSETS.md to canonical brandGeometry; custom solid uppercase vector wordmark, 18 generated SVG assets, shared icon and OG render | Preserve exact path and wordmark; verify deterministic derivatives |
| Home | Seven commercial inquiry categories, multiple overlapping technical narratives, account CTA repeated in body and global closing | Six editorial sections; two product stories and distinct planned institutional direction; one closing invitation |
| Navigation | Four categories following prior local refinement, desktop and portaled mobile sharing a register | Solutions and Company; mobile has equivalent two groups, one conversion action, scroll and focus containment |
| Product content | Capital combined core and legacy Personal presentation; Treasury wrapper and legacy Business presentation; technical copy on company/trust | Shared objective-led journey; keep deep educational routes and qualified PageContext information |
| Pricing and offerings | Account entry routes implemented in source; no current runtime evidence of eligibility, funds movement, trading, settlement or institutional access | Classify public descriptions as informational, conditional, inquiry-only, account-access-described or planned, never as live financial services |
| Editorial | Insights explicitly states no substantive authored publications | Remove primary discovery and sitemap; retain existing supporting/noindex URL; retain educational Learn and research collection links |
| Conversion | Contact email and account entry paths already existed | Contact us, Capital/Treasury/Institutional inquiry topics, separate account access; mailto opens a draft only |
| Footer | Independent account links, legal, secondary services; compact and narrow viewport issues | Central directory; secondary technical links, explicit legal/support/account links, shared appearance selector, improved tap targets |
| CSS/typography | Existing semantic tokens, local CSS modules, font stack references Geist/Inter with system fallbacks; no new font binary or external font fetch identified | Reuse token authority and existing font stack; no new licensing obligations introduced; optical review remains browser gate |
| Metadata | Next metadata, sitemap, icon/OG uses canonical identity | Align site description/OG copy, Insights noindex, preserve redirect policy |
| Legal | Draft legal documents explicitly marked in source; jurisdiction, entity and authorization status not independently established | Retain disclosures and draft labels, no licensed institution claim |
| Motion/media | Local static NXN relief; live public page still had a motion pause control when inspected | No motion added; preserve exact master and static relief; original decorative SVG solution art, no third-party images or fabricated screenshots |
| QA | Playwright configured for 360, 390, 768, 1280, 1440; local Chromium installation incomplete | Browser QA and actual screenshot acceptance remain blocked; source and built HTML are not substitute |

## Reference study — public official content retrieved 2026-12-06

These are principles extracted from official page structure/content, not permission to reproduce proprietary layouts. Current site retrieval sometimes rendered region-specific content and JavaScript-only pages; this was a textual and structural study, not a complete visual audit.

| Reference | Applied principle |
| --- | --- |
| [Robinhood](https://robinhood.com/us/en/) | Concise customer goal and understandable investment context |
| [Stripe](https://stripe.com/) | Clear category boundaries and meaningful conversions rather than copying a large infrastructure catalog |
| [BlackRock](https://www.blackrock.com/corporate/about-us/who-we-are/about-blackrock) | Purpose-led company presentation and restraint; no transfer of regulated status, scale or performance claims |
| [UBS](https://www.ubs.com/global/en.html) | Separate individual and organizational account access |
| [Revolut](https://www.revolut.com/) | Distinct customer experiences described through objectives |
| [Wise](https://wise.com/) | Practical benefits, clear categorization and direct destinations |
| [Apple](https://www.apple.com/) | Focused product presentation and whitespace, not another company's visual compositions |
| [Tesla](https://www.tesla.com/) | Focused presentation as creative quality reference; text retrieval limited to footnotes, full visual study not verified |
| [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/) | Accessibility, adaptive layouts, purposeful typography/materials, legible iconography |
| [Material foundations](https://m3.material.io/foundations/) | Semantic design tokens, accessibility and adaptive components; no external framework introduced |

## Current/source versus target/runtime

- **Current verified source:** `PUBLIC_OFFERINGS` classifies marketed descriptions, audiences, divisions, public availability evidence levels, conversion and disclosure. It is not a provider or authorization registry. Capital and Treasury have application source and known URLs; the public research retrieval could not access App sign-in, Treasury, Docs or Status. The live financial claims remain unverified, so no expansion of availability is authorized.
- **Current production observation:** public retrieval of neptlium.com redirected to www.neptlium.com and returned the older investing-led home, six-capability product menu and a motion pause control. This is a public content observation, not a deployment SHA or browser screenshot.
- **Candidate:** public web components and canonical docs only. Primary surfaces share customer-first structure and semantic tokens. No provider, API, authenticated application, financial state, migration, GitHub workflow or release configuration modifications.
- **Release gates:** actual browser screenshots (before/after) at five configured viewport sizes and all appearances, keyboard/focus, contrast, text resize/reflow, runtime destination checks, independent review, remote publication and production acceptance. Local browser absence prevents completing the visual gate. Do not represent local build as deployed status.

## Art provenance

`SolutionArt`: original procedural SVG authored for this mandate, 640×432 viewbox, two editorial geometries with existing canonical NXN material tokens. Decorative (aria-hidden), no purported account information, no external image requests or animation, no purchased assets. The canonical emblem itself is unchanged and is never replaced by this art. The SVG JSX is both source and render master.

## Candidate validation

- Production build: passed; 67 static pages generated.
- Deterministic brand asset check: passed, 18 assets; canonical geometry unchanged.
- Built HTML inspection: nine primary/supporting pages each have exactly one H1; homepage contains six main sections; primary navigation is limited to Solutions and Company; Institutional does not advertise onboarding; Insights has noindex.
- Main section counts in saved local baseline versus candidate: home 8 → 6, Capital 20 → 4, Treasury 7 → 4, Solutions 5 → 3, Company 5 → 4, Trust 5 → 4. Generated homepage HTML decreased from 75,047 to 61,430 bytes; this is a build artifact comparison, not a runtime performance measurement.
- Browser acceptance attempt: Playwright mobile-390 test could not launch because Chromium headless shell revision 1243 was missing. No baseline/candidate screenshots or live interaction acceptance were produced.
- Final automated verification: Web Node tests 105/105, Vitest unit tests 26/26, Web and shared UI lint and TypeScript checks passed; working diff whitespace check passed.

## Approved chromatic and spatial refinement — 2026-12-06

Owner approved the four-color Sovereign identity, page-specific editorial palettes, Geist typography and responsive spacing. Applied to public Web only through a scoped opt-in in the shared token authority. Fixed planes: home/footer Obsidian; Capital Deep Teal; Treasury and Contact Platinum tint; Institutional deep teal; Solutions, Company, Trust, Insights and legal Paper. Secondary content continues to follow the resolved appearance. The canonical NXN geometry and operational surfaces were not changed.

The font stack no longer merely names Geist: four local variable WOFF2 subsets from pinned Next.js distribution are served with an OFL notice and provenance. The typography scale targets the approved responsive sizes and the footer separates navigation and legal text sizes. Browser screenshot review is still required to validate actual rendered proportions and fallback/zoom behavior.

Verification after change:
- Web Node contracts 107/107 and Vitest 26/26; Web/UI TypeScript and lint passed.
- Production build generated 67 static pages; 18 NXN SVG assets verified.
- Generated HTML confirmed all ten page plane assignments and Web scope; compiled CSS contains fixed colors, font URLs and fluid type tokens.
- Calculated primary/secondary foreground ratios for the selected fixed planes range from 6.55:1 to 18.77:1. This is a palette check, not a full WCAG audit.
- Playwright mobile-390 chromatic/Geist acceptance could not launch: Chromium headless shell revision 1243 was missing; system Chromium launcher also lacks its binary. No browser, screenshot, actual font paint or accessibility acceptance is claimed.
- Remaining acceptance: rendered layouts and navigation across all five viewport sizes and appearances, complete route-level typography/legacy CSS audit, component state and accessibility audit, performance measurements, verified inquiry/account destinations, legal/availability review, independent technical review and shipping authorization. Production remains untouched.

## Original editorial pilot and release acceptance — 2026-12-06

The approved palette and wordmark remain unchanged. The four-image pilot is a bounded original conceptual collection: Capital (ascending metal planes), Treasury (balanced slabs), Institutional (intersecting architecture), Company (architectural detail). No fictional financial figures, dashboards, logos, personnel, clients, or real-facility claims. The Institutional offering remains explicitly planned. The visual direction was approved; individual artwork acceptance is pending. No additional variants were generated.

- Master assets and provenance: `apps/web/assets/sovereign-editorial/manifest.json`; four PNGs outside deployable public paths with SHA-256 checksums, complete briefs, creation method, classification, and restrictions.
- Delivery assets: `apps/web/public/marketing/sovereign/`; eight 640/1280 WebP variants (234,750 bytes total), no metadata, full-frame responsive sources, explicit image dimensions, deferred lower-page loading, decorative empty alt with visible conceptual label.
- A single solution-art component serves Home, Solutions, Capital, Treasury, Institutional and Company; the approved static NXN hero remains independent.
- Shared Web-only marketing icon roles and Link primitive unify the principal editorial actions and navigation glyphs without altering authenticated experiences. Existing navigation focus and disclosure semantics remain in place.
- Validation: Web typecheck/lint, 109 Node contracts, 26 Vitest tests, build with 67 static entries. Local production HTTP verified 65 non-internal manifest routes (54 OK, 11 expected redirects), 42 distinct internal href paths, and 8 WebP responses (MIME and byte length). All eight tested primary HTML pages have one H1, header/footer and canonical metadata; expected artwork figures are present. Redirect targets that leave the site were not followed.
- Browser acceptance contract: 8 primary routes × 2 appearances × 5 viewports (80 cases), including image load, 200% root text scaling and full-page screenshots. Existing marketing navigation, dark-surface and route tests remain. Playwright could not launch Chromium revision 1243; the system Chromium launcher also lacks the executable. No visual, browser accessibility, screenshot, or real-user performance PASS is claimed.
- Remaining release gates: independent browser execution and screenshot/zoom/keyboard review, field performance, operating account/support/availability and legal verification, executive artwork approval, PR review against exact revision, release authorization. Production and authenticated apps are not changed by this candidate.
- Rollback: revert this candidate's editorial commit; previous procedural art and individual link/icon components are restored without changing approved NXN or semantic token authority.

## Marketing experience completion candidate — 2026-12-06

The public experience now uses customer-oriented language and shared capability discovery on Home, Capital and Treasury; differentiated conceptual artwork for Payments, Financial operations and Financial visibility is recorded in the editorial manifest. Capital, Treasury and Institutional include a distinct first-step sequence, question disclosures, availability and an audience-specific closing action. The public contact page exposes six topic-specific email drafts, safe contact guidance and separate account destinations; it does not claim to submit or deliver an inquiry. Learn contains three original evergreen educational guides, separate from unpublished dated Insights/Research. Corporate and trust links preserve the factual boundary on appointments, partnerships, legal approval and availability. No authenticated application, provider or environment mutation is part of this change.

Visual snapshots from the prior candidate must be reviewed against the actual new render before accepting changed baselines. Browser acceptance, actual service-destination availability, legal approval and independent review remain distinct from the source/build gate.
