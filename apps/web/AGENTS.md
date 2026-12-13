# Neptlium Web Engineering Contract

## Authority and scope

`apps/web` owns `neptlium.com`, the public marketing, investor-information, business-product, editorial, SEO and acquisition surface. It owns no authenticated customer session, privileged financial operation, canonical financial state, custody, execution or settlement authority.

Canonical design authority is `docs/experience/DESIGN_SYSTEM.md` with runtime tokens in `packages/ui/src/styles/tokens.css`. Public Web uses the same Neptlium identity as Capital and Treasury while retaining an editorial marketing density. Capital Rails are the canonical mark-derived spatial/authority grammar; extend shared primitives rather than creating page-local fintech artwork.

Before Web work, follow root `AGENTS.md`, `docs/product/PRODUCT.md`, canonical `docs/experience/DESIGN_SYSTEM.md`, current Web source/tests/configuration and relevant open PRs. Do not change App, Admin, API, migrations, providers, remote environments or shared packages unless a verified dependency requires it and task scope explicitly authorizes it.

## Executive direction

The CEO directs positioning, messaging, solution presentation, audiences, editorial strategy, navigation, page structure, visual presentation, photography and calls to action. Implement approved commercial narratives and conceptual product experiences independently of authenticated application readiness, provider activation, database migrations and Production deployment evidence.

Keep static content and public builds independent of App, API, Admin, Treasury and provider runtime wherever appropriate. For transactional calls to action, use the owning surface and its verified operational authority. When direction changes the shared brand or design contract, update its canonical documentation and affected consumers together.

## Current public architecture

Public discovery follows a corporate hierarchy: the primary header contains Products (`/products`), Solutions (`/solutions`), Resources (`/learn`) and Company (`/company`), with Sign in, Contact us and one primary Get started action (`SITE.personalSignUpUrl`). Each domain is a real overview link plus a full-width menu (`NavigationSection` in `lib/content/public-architecture.ts`) with a short description, an overview link and groups whose `density` is `described` (Products, Solutions: label plus one sentence) or `compact` (Resources, Company: labels only): Products (`PRODUCT_GROUPS`: For individuals, For organizations, Infrastructure), Solutions (`SOLUTION_GROUPS`: By audience with Capital, Treasury and Institutional · Planned; By objective), Resources (`RESOURCE_GROUPS`: Learn, Support) and Company (`COMPANY_GROUPS`: Neptlium, Trust). The mobile sheet keeps its head to the brand and Close, lists the four domains as compact rows at its root and the same groups as label-only rows in each detail view, and ends with Get started, Sign in, Treasury access and Contact us. The footer directory (`FOOTER_NAVIGATION`) is Products, Solutions, Resources and Company plus account access; desktop shows it in full and phones (760px and below) collapse the four domains into native `<details>` disclosures while account access stays expanded. The seven commercial inquiry topics are retained in the classification register, not presented as products or primary menu entries. Insights is supporting/noindex until substantive authored publications exist. Educational Learn and investment research remain accessible. Pay, documentation and status remain service/developer destinations under Products · Infrastructure. Durable product ownership and financial authority remain unchanged.

The canonical public register is `PUBLIC_OFFERINGS` in `lib/content/public-architecture.ts`: classification, division, audience, availability, description, conversion and disclosure. Account-access-described does not certify live transactions or registration; conditional, planned, inquiry-only and information-only states may never be promoted to available financial services without evidence. Solutions renders `SolutionStories`; the homepage and `/products` share `PlatformIndex` (Capital, Treasury, Infrastructure and Institutional, with availability wording derived from `PUBLIC_OFFERINGS`); Capital, Treasury and Institutional share `FinancialJourney`. The homepage runs a hero without a category eyebrow beside the labelled, interactive illustrative `HomeProductConsole` (Overview and Allocations tabs showing states and lifecycle stages, never amounts), the platform index, Capital with sign-up, research collections, Treasury, payments, approach and trust, and a closing invitation. Supporting routes (Learn, Research, Press, Pricing, Portfolio, Allocation, Payments, Platform, Security, Insights, Performance, Capital roles and the two solution detail routes) compose `components/editorial-page.tsx` on `home-elite.module.css`; do not add route-local palettes or retired global CSS layers for them. Use the verified NXN master and static artwork; prefer semantic tokens over independent brand palettes.

Legacy `/personal` converges to `/capital`; legacy `/business` converges to `/treasury`. Never reintroduce them as competing canonical product identities.

Canonical product-story routes include `/investments`, `/capital`, `/portfolio`, `/allocation` and `/treasury`.

Personal authenticates at `app.neptlium.com`. Business returns to Neptlium Treasury at `treasury.neptlium.com`. Do not force one audience through the other product’s login.

Route taxonomy and classification are centralized in `lib/content/public-architecture.ts`. Keep them aligned with redirects, metadata, sitemap, header, footer and tests.

## Financial truth

Public Web must not expose repository progress, migration state, provider setup or deployment health as ordinary marketing content. It must not invent customers, balances, AUM, performance, returns, payment history, testimonials, partnerships, licences, regulatory status, custody, provider capability, live execution, settlement or investment availability.

Qualify claims where needed to keep them accurate. Identify a concept or illustration when readers could mistake it for live service or actual customer data. Keep internal implementation status and provider configuration out of ordinary marketing copy.

`UNKNOWN != ZERO`. Provider evidence is not canonical state. Configured is not live. Modeled is not executed. Submitted is not settled. Settled is not reconciled. Wallet observation is not canonical treasury truth by display convention.

## Marketing visual character

One canonical semantic token system applies across public Web, Capital and Treasury. Web MUST consume the approved Sovereign Chromatic Architecture and typography through shared Sovereign tokens in packages/ui/src/styles/tokens.css and Web-only editorial density; raw page-local brand palettes are prohibited. Dark is primary; Light and System are supported. Capital Rails use the canonical rail tokens and the existing Neptlium mark geometry.

Differentiate journeys through product content, information density, rail variant, workflows and fixed editorial planes from the same canonical palette. The fixed brand planes remain stable across the resolved Light/Dark/System theme; the operational surfaces do not opt into this public Web scale.

Avoid crypto-exchange styling, fake trading terminals, decorative token imagery, excessive gradients, glassmorphism, fabricated dashboards, unsupported partner marks and card-per-concept layouts.

Use original Neptlium imagery under the [asset authority](../../docs/experience/ASSETS.md). Apply CEO-approved creative direction to conceptual people, locations, events and product scenes independently of backend readiness. Use the surrounding copy, caption and placement to keep their conceptual meaning clear where a viewer could reasonably read them as documentary evidence. Actual portraits require authorized likenesses.

## Product visualization

Preferred Personal concepts: capital state, portfolio intelligence, allocation lifecycle, activity and documents.

Preferred Business concepts: treasury state, payment lifecycle, approvals, deterministic policy, preflight, risk evidence and audit.

Shared concepts: identity, authority, evidence, ledger, reconciliation and audit.

Illustrative product states must be labeled whenever they could be mistaken for live customer data.

## Navigation and footer

Every top-level domain is a real link. `Sign in` and `Get started` may expose a product chooser rather than guessing account type. Mobile navigation requires large targets, body-scroll lock, focus containment/restoration, Escape close and route-close behavior.

Footer exposes only real routes and approved product destinations, plus concise disclosure. Its social strip uses recognizable monochrome platform SVG marks with accessible names and 44px touch targets. Organization metadata shares the six approved social profile URLs; the verified public GitHub source repository is a separate community destination, not a sameAs profile.

## SEO, accessibility and responsive behavior

Every indexable page requires deliberate title, description, canonical URL, one clear H1, coherent heading order, keyboard access, visible focus, accessible names, sufficient contrast and 44px+ touch targets. Motion respects reduced-motion and must never imply financial execution or performance.

Release viewports: `360, 390, 768, 1280, 1440`.

## CSS ownership

Current design authority is shared tokens/primitives plus the consolidated Web global grammar in `app/globals.css` and route-owned CSS modules. Homepage and product-index composition lives in `app/corporate.module.css`; the masthead, mega menu and mobile sheet in `components/navigation.module.css`; the footer directory in `components/site-footer.module.css`. Refine these modules rather than appending to `globals.css`. Do not restore retired global refinement layers. Shared Capital Rails geometry belongs in `@neptlium/ui`; Web owns only route composition/cropping.

## Required validation

```sh
git diff --check origin/main...HEAD
pnpm --filter @neptlium/ui typecheck
pnpm --filter @neptlium/ui lint
pnpm --filter @neptlium/web typecheck
pnpm --filter @neptlium/web lint
pnpm --filter @neptlium/web test:node
pnpm --filter @neptlium/web test:unit
pnpm --filter @neptlium/web build
```

Retain the Node architecture/source contracts in `test/`. Vitest owns executable unit behavior in `unit/` through `vitest.config.ts`; it must not collect the Node or Playwright suites. The `test` script remains an alias for the Node suite. Both test commands are required in CI and Product Family Validation.

Use GitHub-hosted Ubuntu for Playwright. Source inspection is never a browser, accessibility, performance or production PASS.

Keep the public masthead opaque Obsidian across every appearance and route. Preserve the canonical NXN lockup and one visible Get started CTA at narrow mobile widths. Research imagery must be distinct by sector and explicitly conceptual; do not present synthetic photography as documentary evidence.

## Customer-led completion

Home, Capital and Treasury share the capability discovery composition, with a distinct traceable conceptual artwork for each of the four Capital and three Treasury capabilities. The three solution journeys include objectives, practical next steps, native question disclosures, availability and audience-specific closing actions. Capital account access, Treasury access/inquiries and planned Institutional expressions of interest must remain separate. Contact uses six explicit topic-specific email drafts (not a delivered form); never represent an inquiry as submitted until a genuine delivery contract exists. Public Learn provides three original educational guides, distinct from unpublished dated Insights/Research. Do not invent named leadership, regulatory status, legal approvals or service availability. Keep engineering state language in technical documentation and use clear customer-facing language in marketing.
