# Neptlium Web Engineering Contract

## Authority and scope

`apps/web` owns `neptlium.com`, the public marketing, investor-information, business-product, editorial, SEO and acquisition surface. It owns no authenticated customer session, privileged financial operation, canonical financial state, custody, execution or settlement authority.

Canonical design authority is `docs/experience/DESIGN_SYSTEM.md` with runtime tokens in `packages/ui/src/styles/tokens.css`. Public Web uses the same Neptlium identity as Capital and Treasury while retaining an editorial marketing density. Capital Rails are the canonical mark-derived spatial/authority grammar; extend shared primitives rather than creating page-local fintech artwork.

Before Web work, follow root `AGENTS.md`, `docs/product/PRODUCT.md`, canonical `docs/experience/DESIGN_SYSTEM.md`, current Web source/tests/configuration and relevant open PRs. Do not change App, Admin, API, migrations, providers, remote environments or shared packages unless a verified dependency requires it and task scope explicitly authorizes it.

## Executive direction

The CEO directs positioning, messaging, solution presentation, audiences, editorial strategy, navigation, page structure, visual presentation, photography and calls to action. Implement approved commercial narratives and conceptual product experiences independently of authenticated application readiness, provider activation, database migrations and Production deployment evidence.

Keep static content and public builds independent of App, API, Admin, Treasury and provider runtime wherever appropriate. For transactional calls to action, use the owning surface and its verified operational authority. When direction changes the shared brand or design contract, update its canonical documentation and affected consumers together.

## Current public architecture

Public discovery is solutions-led: the primary header contains Solutions and Company, with Sign in, Contact us and one primary Get started action (`SITE.personalSignUpUrl`). Solutions exposes exactly Capital (individuals), Treasury (businesses) and Institutional (planned) as journeys, then discloses their capabilities in two groups: For individuals (`CAPITAL_CAPABILITIES`: Investments, Portfolio, Allocation, Intelligence) and For businesses (`TREASURY_CAPABILITIES`: Payments, Financial operations, Financial visibility). Company adds a Resources group (`LEARNING_RESOURCES`: Learn, Research, Security, Leadership & partnerships). The mobile sheet shows the same journeys, capabilities and resources at its root, with Get started, Sign in, Treasury access and Contact us. The footer directory (`FOOTER_NAVIGATION`) is Solutions, Capital, Treasury, Company and Resources plus account access, shown in full on every viewport. The seven commercial inquiry topics are retained in the classification register and discoverable on Solutions as expressly inquiry-only topics, never as products or primary menu entries. Access and pricing is a supporting Company and footer destination. Insights is supporting/noindex until substantive authored publications exist. Educational Learn and investment research remain accessible. Technical platform, Pay, documentation and status are secondary service/developer destinations. Durable product ownership and financial authority remain unchanged.

The canonical public register is `PUBLIC_OFFERINGS` in `lib/content/public-architecture.ts`: classification, division, audience, availability, description, conversion and disclosure. Account-access-described does not certify live transactions or registration; conditional, planned, inquiry-only and information-only states may never be promoted to available financial services without evidence. The homepage and Solutions share `SolutionStories`; Capital, Treasury and Institutional share `FinancialJourney`. The homepage runs hero, solutions, an investor section with sign-up, research collections, a business section, how Neptlium works, approach and trust, resources and a closing invitation. Supporting routes (Learn, Research, Press, Pricing, Portfolio, Allocation, Payments, Platform, Security, Insights, Performance, Capital roles and the two solution detail routes) compose `components/editorial-page.tsx` on `home-elite.module.css`; do not add route-local palettes or retired global CSS layers for them. Use the verified NXN master and static artwork; prefer semantic tokens over independent brand palettes.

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

Current design authority is shared tokens/primitives plus the consolidated Web global grammar in `app/globals.css` and route-owned CSS modules. Do not restore retired global refinement layers. Shared Capital Rails geometry belongs in `@neptlium/ui`; Web owns only route composition/cropping.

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


## Commercial public communication

The `PUBLIC_OFFERINGS` register remains the public product and inquiry classification authority. The homepage introduces commercial information without inventing a promotional campaign; `/pricing` uses `ACCESS_PATHS` and `COMMERCIAL_TERMS` in `lib/content/commercial-access.ts` only for informational, audience-specific access and disclosure. This is not a price catalogue or purchase authority. Keep /pricing noindex until the owner-approved commerce catalogue and legal release decisions are integrated. Do not duplicate the unmerged NXN-COM-001 membership catalog or assign unapproved entitlements. Before publishing a real offer, verify the owning catalog/version, eligible jurisdictions and users, provider/capability evidence, amount/currency/cadence, receipt and contract boundaries, applicable taxes, caps, exclusions, validity, renewal, cancellation and approved disclosures. Derive an actionable CTA only from the authorized product contract.

Capital and Treasury present labeled non-executing lifecycle examples. Investment concepts compare objectives, material risks, costs and liquidity without representing an available product. Preserve source-derived NXN assets as backgrounds. The responsive comparison is a reading column on phones; motion is progressive enhancement, never a prerequisite for seeing or operating content. Verify 320–430px including 200% type, standard release viewports and reduced motion in addition to existing checks.
