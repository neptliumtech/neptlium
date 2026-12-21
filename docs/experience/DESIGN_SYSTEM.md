# Neptlium Experience System (NXS)

**Status:** Authoritative
**Runtime token authority:** `packages/ui/src/styles/tokens.css`
**Shared component authority:** `packages/ui/src/components/**`
**Company and product identity:** [Product constitution](../product/PRODUCT.md) and [product naming](../product/HIERARCHY.md)

> Every movement has authority. Every position has evidence.
> This document governs Marketing, Capital, Treasury, authenticated product, intelligence, records, settings and future provider-powered workflows. It never changes financial authority: the canonical ledger remains truth, provider state remains evidence, transaction intelligence remains observational and policy/preflight remains fail-closed.

## 1. Product character

Neptlium is advanced, precise, calm, premium, financial, institutional, responsive, evidence-aware and human-controlled. Avoid generic fintech dashboards, exchange aesthetics, neon crypto styling, pervasive glassmorphism/gradients, random card grids, oversized rounded rectangles, SaaS-template composition and gamification.
Marketing and authenticated products share one identity but intentionally differ in density. Marketing is editorial and spacious. Capital and Treasury are operational, evidence-aware and denser.

Use the [asset authority](ASSETS.md) for original imagery, approval and production derivatives. Align media with Neptlium’s neutral and Sovereign Teal roles, preserve legibility of overlays, plan editorial crops for mobile and wide layouts, and provide still alternatives for essential motion content.

### Capital application shell

The authenticated Capital layout opts into the shared `nxs-capital` theme scope through `AppShell`. The shared token file owns the light and dark surface, navigation and accent roles. The shared theme provider continues to own appearance preference and initialization. Capital uses the existing navigation routes, with a visible focus treatment and a 44px minimum sidebar row height at default text size.

Financial headlines use the shared numeric font with tabular figures. Overview and Capital target 30–36px on desktop and 26–32px on mobile at default text size. Long values may wrap. A recorded zero, an uninitialized balance and unavailable data each retain their existing domain state.

Capital link and button feedback uses the shared fast motion duration and easing, including the reduced-motion token overrides. Check both themes and keyboard focus on Overview, Portfolio, Invest, Capital, Activity, Support and Settings. Include long financial values and unavailable data when comparing the same authenticated fixtures at mobile, tablet and desktop widths.

## 2. Token authority

Applications MUST consume semantic variables from `@neptlium/ui/styles/tokens.css`. Pages and feature components MUST NOT establish competing palettes, spacing scales, radii, shadows, typography scales or financial-state colors.
The legacy operational NXS foundation remains a compatibility baseline for applications not yet migrated:

- Absolute `#000000` — cinematic/deep transitions only.
- Sovereign Obsidian `#090C11` — primary dark canvas.
- Midnight Sovereign `#0C1625` — deep canvas.
- Carbon Slate `#10151E` — primary surface; elevated surface `#182231`.
- Liquid Platinum `#EEF0F3` — primary dark text; Titanium Silver `#9CA8B8` — muted text.
- Sovereign Teal `#006E65` — light-theme accent; Ion Signature `#70C9B9` — dark-theme accent.
- Light Canvas `#F1F2F3` — neutral light foundation. Capital inherits the shared neutral theme without green-tinted overrides.
- Existing financial and operational status meanings remain unchanged. Existing logo and corporate positioning remain authoritative.
- Runtime authority: `packages/ui/src/styles/tokens.css`. Legacy token names are compatibility aliases, not separate palettes.
  Semantic tokens include background/surface/foreground, brand, border/divider, success/warning/danger/info, financial positive/negative/neutral and lifecycle states. Color is never the only status cue.
  Subtle dark canvas signatures are defined centrally for Home, Capital, Portfolio, Allocation, Investments, Intelligence, Treasury, Institutional, Infrastructure, Security, Insights and Company. They are not independent page themes.

### Token selection

| Layer                      | Current source and examples                                                                                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundation                 | `--n-canvas`, `--n-surface`, `--n-warm-white`, `--n-teal-primary`                                                                                                                         |
| Semantic                   | `--color-canvas`, `--color-surface-2`, `--color-text-primary`, `--color-border-focus`, `--color-accent-primary-pressed`                                                                   |
| Status and financial       | `--color-success`, `--color-warning`, `--color-danger`, `--color-info`, `--color-status-pending`, `--color-status-restricted`, `--color-financial-positive`, `--color-financial-negative` |
| Data visualization         | `--color-chart-positive`, `--color-chart-negative`, `--color-chart-projected`, `--color-chart-allocation-1`                                                                               |
| Components and composition | Shared components consume semantic roles for their states. Application layouts compose those components within their own density and workflow.                                            |

Use labels or symbols alongside color for critical states. Distinguish chart series with direct labels, line patterns or accessible data tables.

### Approved global Sovereign Chromatic Architecture (2026-12-06)

The immutable corporate identity is Obsidian `#101214`, Pure White `#FFFFFF`, Brushed Platinum `#BFC5CB` and Deep Teal `#005C57`. The existing NXN outline and vector wordmark are unchanged. The canonical token file defines one shared tonal family for Web and the personal application, selected by `data-neptlium-surface="web"` and `data-neptlium-surface="wealth"`. Web retains its fixed editorial planes and editorial type scale; Wealth retains compact operational density and the same status, ledger and authorization semantics. Future application upgrades must adopt these roles rather than invent another palette. Other operational applications remain on compatibility tokens until their own rendered acceptance is verified.

| Public surface | Fixed hero / editorial plane |
| --- | --- |
| Home, footer | Obsidian |
| Capital | Deep Teal |
| Treasury, Contact | Platinum tint |
| Institutional | Deep Obsidian-Teal |
| Solutions, Company, Trust, Insights, legal | Pure White |

Reading and secondary sections inherit resolved Light, Dark or System appearance except for deliberately fixed editorial planes. Scope their foreground, background, focus, border and artwork roles together through `data-sovereign-plane`. Never switch a fixed hero to an incompatible contrast scheme merely because the user changes appearance.

## 3. Themes

Dark is the primary Neptlium experience. Light and System are first-class. System follows `prefers-color-scheme`; the explicit preference persists under `neptlium-theme`. On the official HTTPS website and personal application only, an explicit appearance change also writes an allowlisted one-year `neptlium-appearance` first-party preference cookie scoped to `neptlium.com`. It takes precedence over origin-local preference and never carries session or account data. Preview and local hosts use local storage only. No change to authentication cookies or authorization is permitted. Light uses a deliberately derived neutral Sovereign palette and is not an inversion.
All themes must preserve status meaning, focus visibility, financial legibility, tables, forms, overlays and charts.

**CURRENT:** Web, App and Treasury use the shared [ThemeProvider and boot script](../../packages/ui/src/providers/ThemeProvider.tsx). On first paint the boot script resolves the browser preference or stored choice, sets `data-theme`, `data-theme-preference` and browser `color-scheme`. The provider reapplies preference during hydration and follows system changes in System mode. Local storage is per browser origin; the explicit official Web/Wealth appearance cookie is the only cross-origin preference. Admin explicitly renders Light. Pay, Docs and Status retain local styling. Browser theme-color metadata belongs to each application layout.

**TARGET:** Reuse the boot and provider contract on relevant interactive surfaces, preserving the resolved appearance through hydration. Verify blocked storage, fresh sessions, persisted selection, system changes, explicit overrides, browser chrome, logo and image treatment, charts and form states. Executive direction may set a Web editorial appearance using shared tokens.

## 4. Typography

Two roles govern typography:

1. Editorial display — major public propositions and selected high-level product moments.
2. Product sans — navigation, controls, forms, labels, tables, operational content and numerical data.
   Use repository/project-available licensed families and safe fallbacks. Do not claim proprietary third-party fonts.
   Canonical roles: Display XL/L/M, H1/H2/H3, Body XL/L/Body/Small, Label/Eyebrow/Caption, Financial XL/L/M/S and Mono/Data. Financial/data values use tabular numerals where alignment matters. Authenticated surfaces must not inherit poster-scale marketing type.
   Use `--font-sans`, `--font-display`, `--font-mono` and `--font-numeric` from the token source. The display stack inherits the shared sans stack. Web and Wealth use the same locally served, unmodified Geist variable font files and shared `fonts.css` declarations; no external font request. Both deployments carry byte-identical font files and the OFL notice; enforce that parity through the source contract. The sans and mono stacks accept Geist, Inter and IBM Plex Mono variables where configured and otherwise fall back to local/system families. A fallback declaration establishes no bundled font or license. Record the license and loading strategy when adding a font. Preserve readable fallback metrics, wrapping under zoom and localization, and stable column alignment with tabular figures. Use larger editorial display on Web, readable compact body sizes in operational surfaces and mono for code, identifiers and developer examples.

### Public Web type and space specification

Use locally served, unmodified Geist Sans Variable and Geist Mono Variable (technical identifiers only); font files come from the pinned Next.js 16.2.10 distribution, with the Geist project OFL notice recorded in Web and Wealth public fonts. The wordmark remains vector artwork. No external font calls are required. Body 16px/1.6 at 400; hero 600 at 1.05, inner page 600 at 1.1, section 500 at 1.15, subhead 500 at 1.25. Hero target sizes at 390/768/1440px: 44/60/80px, inner hero 38/48/64px, section 32/40/48px. Fluid rem-based interpolation respects browser text settings. Desktop header actions and navigation 15px, mobile navigation 18px and buttons 16px. Footer links 14px, legal metadata 13px, and captions 12px; preserve mobile 44px+ targets.

Content width up to 1440px; 64/32/24px desktop/tablet/mobile gutters (20px on very narrow screens); sections 112/80/64px; header 80/72/64px; reading width 70ch. Footer top padding 80/64/48px. Shared type and layout tokens govern public Web while preserving operational density elsewhere.

## 5. Geometry

Canonical spacing, containers, radii, shadows, motion, z-index and responsive gutters live in the token authority. Use the 4/8-derived rhythm. Marketing may breathe; operational surfaces may be denser. Elevation is exceptional. Prefer planes, rules, rows, tables and whitespace over nested cards.
Public Web marketing header target is 80px desktop, 72px tablet and 64px mobile. Authenticated header sizing remains independently governed. Authenticated shell uses its own compact operational header/navigation geometry.

Public Web identity hierarchy: the canonical standalone NXN emblem leads the horizontal lockup; the custom NEPTLIUM wordmark supports it. Its solid, optically weighted uppercase letterforms use closed vector outlines with controlled counters, not thin strokes or decorative 3D effects. The public masthead and mobile navigation use the dark two-colour lockup: Platinum emblem and White wordmark on opaque Obsidian. The footer uses the appropriate neutral, theme-aware lockup. The masthead reserves 36px emblem and 116px wordmark at desktop, 32px and 96px on narrow phones (28px/88px at 360px and below), with an 8px/4px gap and a minimum 44px link target. Artwork never substitutes for the identity lockup. Homepage artwork is a full-bleed, static architectural composition derived from the NXN geometry reference, not an enlarged emblem. Precisely cut platinum and graphite planes with restrained teal accents extend across the hero; responsive crops and an Obsidian overlay protect the copy on all screen sizes.

## 6. Component grammar

Shared primitives belong in `@neptlium/ui`. Reuse before creating. Canonical families include:

- action: Button, IconButton, Link;
- identity: Logo/BrandMark, Avatar;
- layout: Container, Stack, Cluster, Grid, Section, Divider, Surface/Panel/Card;
- forms: Input, Textarea, Select, Checkbox, Radio, Switch, Field, FieldMessage;
- overlays: Dialog, Sheet, Popover, Dropdown, Tooltip;
- navigation: Tabs, Breadcrumb, Pagination, authenticated navigation/account menu;
- feedback: Badge, Status, Alert, Notice, Empty/Loading/Skeleton/Error/Restricted states;
- data: Table/DataTable, Amount/CurrencyValue/Percentage/Delta/Balance;
- finance: TransactionRow/Status, EvidenceStatus, PortfolioSummary, PositionRow, AllocationBar, AuthorityProgress;
- marketing: header, hero, display headline, CTA, closing CTA and footer.
  This vocabulary covers the design contract. Check the [shared exports](../../packages/ui/src/index.ts) and [component source](../../packages/ui/src/components) for implementation before specifying reuse. Shared controls own accessible names, keyboard operation, state styling and focus behavior. Application compositions own routing, data, mutations and domain-specific recovery.

Use the existing Lucide dependency for UI icons where an equivalent exists. Align strokes and optical size across neighboring controls. Give icon-only controls an accessible name and hide redundant decorative icons from assistive technology. Partner and provider marks follow [asset authority](ASSETS.md).

## 7. Financial authority presentation

UI state MUST preserve:
`UNKNOWN != ZERO`
`PROVIDER OBSERVATION != CANONICAL LEDGER`
`APPROVED != SUBMITTED`
`SUBMITTED != SETTLED`
`SETTLED != RECONCILED`
`VISIBLE != AUTHORITATIVE`
Supported presentation states include Available, Pending, Processing, Settled, Reconciling, Failed, Restricted, Unknown and Unavailable.
Money-movement UX is modeled as:
**Intent → amount/asset → source/destination → policy/preflight → review → authorization → submission → provider processing → evidence → ledger posting → reconciliation → available/settled**.
The component system may represent every stage even while execution is disabled. Disabled capability must render unavailable/restricted state; it must never fabricate successful execution.

## 8. Public grammar

Public expression: **Capital, intelligently managed.**
Canonical route propositions:

- Capital — Your capital. Your portfolio. One clear view.
- Treasury — Operate capital with control.
- Investments — Invest beyond the ordinary.
- Intelligence — Intelligence for every capital decision.
- Institutional — Infrastructure for modern capital.
- Infrastructure — Build on Neptlium.
  Composition is header → generous opening space → proposition → concise support → appropriate CTA → intentional whitespace → evidence/product composition → structured sections → closing proposition. Pages need not share identical heroes.
  `/personal` remains legacy convergence to `/capital`; `/business` remains legacy convergence to `/treasury`.

## 9. Authenticated Capital

Capital is an operational environment, not a marketing page or trading terminal. Canonical hierarchy follows Overview, Capital, Portfolio, Investments, Activity/Records, More/Workspace and Settings as supported by repository routes. Funding, withdrawal, transfer, wallet and allocation experiences must display real domain state and safe disabled states.
Treasury remains a separate organization product and authority boundary.

## 10. Treasury

Treasury is a controlled business capital environment. Its UX may expose only repository-supported liquidity, balances, accounts, movement, approvals, records, evidence, reconciliation, controls, operators and policy. Future execution stays gated until backend/provider authority is explicitly activated.

## 11. Intelligence

Intelligence is decision-support. Distinguish observation, analysis, recommendation, evidence, authorized action and canonical financial state. Transaction intelligence remains non-canonical. Never use visual confidence to imply financial authority.

## 12. Responsive and accessibility

Validate representative widths: 320, 360, 375, 390, 412, 430, 768, 1024, 1280, 1440 and 1600+. Mobile is recomposed rather than shrunk desktop. Tables require deliberate overflow/record-view behavior. Touch targets remain accessible.
WCAG 2.2 AA is the minimum target: semantic HTML, landmarks, coherent headings, keyboard operation, visible focus, labels, focus-managed overlays, sufficient contrast, reduced motion, meaningful errors and non-color status cues.

## 13. Motion

Use motion only for cause/effect, hierarchy, continuity and state. Shared durations/easing come from tokens. Respect `prefers-reduced-motion`. Never animate a financial state in a way that implies execution, settlement or reconciliation not established by domain authority.

## 14. Contribution rules

Before frontend work:

1. Read this document and nearest `AGENTS.md`.
2. Reuse canonical tokens and primitives.
3. Preserve product and financial authority boundaries.
4. Test dark/light/system, responsive behavior, keyboard/focus and non-color state semantics.
5. Do not add raw brand colors or a new type/spacing/radius system in page-local CSS.
6. If a missing primitive is genuinely shared, add it to `@neptlium/ui`, document it and migrate consumers.
7. Provider configuration/execution is outside design authority.
   Legacy CSS may remain temporarily where deleting it would create unsafe migration risk, but it MUST consume canonical semantics and MUST NOT define a competing active system. Any exception must be documented and removed in a focused migration.

## 15. Neptlium Capital Rails

The corporate identity uses Obsidian `#101214`, Pure White `#FFFFFF`, Deep Teal `#005C57` and Platinum `#BFC5CB`. These are identity roles, not replacements for accessible operational state tokens. Public homepage artwork is static, architectural and decorative; it must not depict financial execution.

Capital Rails are the proprietary spatial and authority grammar derived from the three directional axes of the approved NXN Sovereign emblem. They are part of this design system, not a marketing artwork layer.

### Geometry

- Preserve the reference-derived NXN directional axes: two inclined structural axes and an oblique connecting axis. The emblem itself retains its stepped shoulders, narrow upper slit and asymmetric lower notch. The canonical source is `brandGeometry.ts`.
- Rails may translate, crop, branch through nodes and change depth, but must remain recognizably related to the canonical angles and proportions.
- Avoid literal pipes, generic blockchain networks, circuitry, particles, neon grids or arbitrary bezier decoration.
- Most rail geometry is distant/structural. Active movement is exceptional.

### Primitive vocabulary

CapitalRails is the shared SVG primitive. Supported variants are movement, position, allocation, evidence, treasury, infrastructure and security. CapitalRailStage is the operational lifecycle primitive. Nodes may be neutral, active, evidence, authorized, reconciling, complete, restricted or failed.

Color mapping is semantic:

- shadow/distant rail → deep mineral teal;
- structural rail → mid/mineral teal;
- active movement/authority → primary teal;
- evidence → bright teal;
- luminous teal → rare exceptional signal only;
- failure/restriction/reconciliation → existing canonical status tokens.

### Motion

Rail progression communicates direction or an active state transition only. Node activation communicates focus/state. Motion uses transform/opacity/stroke-dashoffset and canonical timing. No scroll-jacking or blocking animation. prefers-reduced-motion removes progression animation while preserving structure and labels.

### Marketing use

Marketing may use expressive cropped rail fields, spatial depth and one signature hero object. Different routes use different variants rather than identical artwork. Background rails remain subordinate to copy. The closing experience may visually converge toward the Neptlium mark.

### Authenticated use

Capital Rails become quiet and operational. Use them for canonical position relationships, supported transaction progression, evidence/reconciliation and loading/progress relationships. Never use animation or an active node to imply execution that domain state has not established.

### Treasury use

Treasury may use the strongest operational rail expression to explain capital sources/destinations, authority, approvals, evidence and reconciliation. Unknown organization state must remain unknown; a rail must not manufacture a balance, permission, settlement or capability.

### Authority mapping

A movement lifecycle may distinguish Intent → Policy/Preflight → Review → Authorization → Submission → Provider Processing → Evidence → Ledger Posting → Reconciliation → Available only when those stages exist in the real domain. Provider confirmation never receives the Available treatment until canonical ledger/reconciliation authority establishes it.

### Performance and accessibility

Prefer SVG/CSS/browser-native animation. Do not add an animation dependency solely for rails. Keep decorative rail SVGs aria-hidden; semantic rails require a concise accessible label/legend. Financial meaning never depends on color or motion. Mobile crops complexity before shrinking text or controls.

### Extension rule

Future developers MUST extend CapitalRails, its canonical rail tokens and documented variants before creating new rail artwork. Page-local rail palettes, independent node semantics, duplicated mark-derived SVG geometry and generic fintech network art are prohibited.

## 16. Current Web product language

The [Public Web contract](../../apps/web/AGENTS.md) governs executive direction and public language. The baseline below describes the existing product expression.

Public discovery is organized around **Solutions → Capital, Treasury, Institutional (planned)**, with grouped capabilities for individuals and businesses, and **Company → About, approach, trust, contact**, with a Resources group. The header's primary action is Get started (account creation); Contact us and Sign in stay beside it. Two customer-facing product families remain Capital and Treasury; Institutional is planned, not an available service. Portfolio, investments, allocation, intelligence, payments and liquidity are subordinate capabilities. Technical infrastructure and developer resources are secondary utility links. Insights enters primary discovery only when substantive authored publications exist.

Public marketing uses full-bleed static NXN-inspired and conceptual editorial artwork as decorative CSS backgrounds within the containing hero, solution chapter or discovery tile, never as separate framed image elements. Use responsive crops and semantic-plane overlays with a protected copy zone; keep real headings, links and any necessary conceptual disclosure in the foreground. Do not convert informative brand assets, authorized portraits or genuine product screenshots into decorative backgrounds. Preserve selective tonal sections, a shared financial journey layout and one shared editorial composition (`EditorialPage`) for supporting routes, which uses only fixed Sovereign planes (obsidian, capital, institutional, platinum, paper) and semantic tokens. Do not turn illustrations into synthetic account dashboards. The wordmark, mark geometry, artwork palette and theme semantics remain canonical. The footer uses shared theme preference (System, Light, Dark), legal, support and real account destinations. Preserve the same customer hierarchy and accessible disclosure on desktop and mobile.

### Public claims

Marketing claims must remain within repository truth. Use implemented/available language only when the capability exists at the relevant boundary. Identify illustrative or limited experiences when needed for accurate interpretation. Never present configured providers, synthetic intelligence, illustrative product states or future execution architecture as live capability.

### Host authority

The canonical public metadata authority is `https://neptlium.com`. Sitemap, robots, OpenGraph, structured data and route metadata use that origin. Deployment/domain redirects must converge alternate hosts to the same canonical origin before production certification.

<!-- Validation baseline: canonical design system final production gate. -->

## 17. One experience system

Neptlium has one experience system with contextual density, not separate application brands.

| Mode                           | Primary surface | Expression                                                         |
| ------------------------------ | --------------- | ------------------------------------------------------------------ |
| Public / Editorial             | `apps/web`      | Spacious, explanatory, product-demonstrative                       |
| Authenticated / Operational    | `apps/app`      | Financially hierarchical, concise, action-oriented                 |
| Institutional / Organizational | `apps/treasury` | Higher-density organization capital operations                     |
| Focused Transactional          | `apps/pay`      | Minimal, trusted transaction flow                                  |
| Operator                       | `apps/admin`    | Highest information density and authorized diagnostics             |
| Technical                      | `apps/docs`     | Developer and integration information                              |
| Programmatic                   | `apps/api`      | Stable contracts, structured errors and clear recovery information |
| Operational Public             | `apps/status`   | Service availability                                               |

These modes share Neptlium mark/wordmark, Mineral Teal and neutral semantics, typography roles, spacing rhythm, geometry, borders, button grammar, financial-value grammar, icon grammar, Capital Rails, motion principles, state semantics and terminology. Layout and density MAY differ by audience.

A customer moving from `neptlium.com` to `app.neptlium.com` crosses an authentication boundary, not a brand boundary.

## 18. Provider-neutral presentation

Provider integrations MUST NOT introduce provider visual identity as Neptlium product identity. Hyperliquid or Aster must not redefine Invest; Circle must not redefine Capital; Stripe must not redefine Payments; a future Mercury integration must not redefine Treasury.

The presentation dependency is:

```text
Neptlium UI
    ↓
Normalized Neptlium state
    ↓
Neptlium domain / capability
    ↓
Provider adapter
```

Shared UI MUST NOT call provider SDKs directly or render arbitrary provider-native errors. Provider-specific colors may appear inside a materially appropriate asset/network/provider identity mark or required disclosure, but MUST NOT become application theme tokens or financial-state semantics.

## 19. Shared theme and component authority

The existing shared theme contract is authoritative. Dark, Light and System are the supported modes; System follows browser/OS preference and explicit preference persists through the existing `neptlium-theme` contract. Applications MUST converge toward the shared implementation rather than establish independent theme systems.

`@neptlium/ui` owns genuinely cross-surface presentation primitives. Convergence candidates include theme control, Status, Amount/FinancialValue/Balance, transaction/position/activity rows, Tabs, AccountMenu shell, Empty/Unavailable/Restricted/Pending/Error states, Skeleton, PortfolioSummary, CapitalSummary and allocation visualization. Application-owned routing, data loading, authorization and domain behavior remain application-owned.

Shared presentation consumes normalized Neptlium state and never owns provider calls or provider financial authority.

## 20. Recorded convergence debt

The following verified implementation debt is recorded for focused follow-up work; it is not an independent design authority and is not corrected by this architecture lock:

| Path                                               | Debt                                                                          |
| -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `apps/pay/app/global.css`                          | CONVERGE/REPLACE local palette with canonical semantic tokens                 |
| `apps/status/app/global.css`                       | CONVERGE/REPLACE local palette with canonical semantic tokens                 |
| `apps/docs/app/global.css`                         | CONVERGE/REPLACE local palette with canonical semantic tokens                 |
| `apps/admin/app/global.css`                        | CONVERGE local light palette into canonical theme semantics                   |
| `apps/admin/app/layout.tsx`                        | CONVERGE hard-coded appearance to shared Light/Dark/System authority          |
| `apps/app/components/navigation/ThemeSwitcher.tsx` | REPLACE local theme-control behavior with shared authority                    |
| `apps/app/app/global.css`                          | CONVERGE dark-only color-scheme assumption with first-class Light/Dark/System |

The numeric timings in [motion.ts](../../packages/ui/src/theme/motion.ts) currently differ from the CSS durations in [tokens.css](../../packages/ui/src/styles/tokens.css). CSS uses 100/140/200/320 ms and currently reduces those values to 1 ms under reduced motion. The JavaScript fast/normal/slow durations are 120/180/250 ms. Treat CSS as canonical for new CSS work and verify reduced-motion behavior separately for JavaScript consumers. Prefer transform and opacity for short feedback. Keep essential content and interaction available throughout transitions. For editorial video and scroll-linked motion, preserve a static alternative and verify initial-load impact.

These classifications authorize no migration by themselves. Theme and experience migrations require focused implementation PRs with responsive, accessibility and financial-state validation.

## 21. Capital Rails continuity

Capital Rails remain one Neptlium-owned spatial/motion grammar across modes. Web may use them expressively; App uses them quietly and operationally; Treasury may use them to clarify organization capital authority; Admin may use them diagnostically. The geometry, semantic state mapping and financial-authority constraints remain those defined in section 15.

Provider replacement MUST NOT require new rail geometry, provider-colored lifecycle semantics, or a provider-branded customer experience.

### Stable Sovereign masthead and editorial discovery

The public marketing masthead is always opaque Obsidian with the verified NXN emblem in Brushed Platinum and NEPTLIUM wordmark in Pure White and a single Get started action (the existing Capital signup destination), independently of page, scrolling, and system appearance. Desktop access actions remain secondary. On mobile the portaled menu has a fixed masthead, independently scrolling grouped discovery, a distinct resource plane and an account-access layer; its CTA, close control, keyboard focus and scroll behavior remain available at narrow widths. The identity and page-specific chromatic planes are not changed.

Capital discovery uses four distinct editorial photographs, while thematic research uses five distinct industry scenes. All nine are conceptual, synthetic editorial imagery; they must not imply a real facility, customer, product or investment performance.

### Corporate brand distribution and company experience

The emblem remains one solid path. Compose brand colours through the emblem, wordmark and appropriate surface: Deep Teal emblem with Obsidian lettering on White; Brushed Platinum emblem with White lettering on Obsidian. Monochrome alternatives support print and narrow use. The primary icon remains Platinum on Obsidian; a White-on-Deep-Teal icon is available only as an alternative for brand communications, not a replacement application identity. The public brand library at `/company/brand` presents the same source-derived assets with explicit background requirements and downloads.

Company, Leadership and Press are shared Sovereign editorial experiences. Executive responsibilities are a framework, not a list of appointments. Publish individual profiles, images or partner names only when approved and verified. No fabricated corporate history or institutional proof.

### Public experience completion

Home and the Capital/Treasury journeys share a visual capability discovery composition with responsive conceptual editorial imagery for each of their seven capabilities. Use the same 3:2 image grammar, captions and semantic planes without presenting imagined people, workplaces or workflows as actual customers or product evidence. Journey pages progress from a financial objective to discovery, next steps, practical questions, availability and an audience-specific closing action. Contact separates financial inquiries, support, collaboration and press; topic links open email drafts rather than asserting delivery. Native disclosures and anchor navigation must remain keyboard usable and visible below the stable masthead. Learn is educational; dated Research/Insights and leadership profiles require genuine publication evidence.

## Shared website-to-Wealth acceptance gate

The brand foundation is shared, not the marketing layout: inspect the actual public homepage, sign-in, registration, onboarding, protected Overview, Portfolio, Capital and settings in the same browser at 320, 390, 768 and 1440 CSS px in Light, Dark and System. Compare computed font family, canvas, contrast, emblem geometry, browser theme and visible focus. Preserve compact financial headlines; unknown is never zero. Use genuine isolated Supabase Auth, dedicated test identity, and verify reload and sign-out. Static stories are component evidence only, not authenticated acceptance. No public release must depend on completing the Wealth reconstruction; no shared-design candidate may be merged without applicable checks and independent exact-SHA review.

### Mobile-first public communication

**TRANSITION — mobile-first Web acquisition candidate:** compose the narrow viewport first. Keep the headline, customer outcome, focused actions and a protected copy zone visible before long discovery chapters. Direct audience entry links lead to Capital, Treasury and the explicitly planned Institutional direction. Compact section rhythm, readable rem-based type, full-width or wrapping touch targets, semantic planes and short contextual paragraphs take precedence over desktop-sized artwork reveals. At wider widths the same architecture expands, rather than adding a separate mobile brand. All artwork remains an integrated decorative background.

Commercial information follows a consistent journey: audience and objective → capabilities and practical value → research or account path → requirements, risks and applicable terms → contact or account access. For investment concepts, distinguish educational collections from purchasable products. Offers, concessions, membership prices, savings rates, fee waivers and benefits require approved, current, attributable commercial terms and eligibility; never derive them from competitors. Customer-facing disclosure is concise and meaningful, not internal implementation status. Benchmark principles (not visual copies or product claims): Robinhood's outcome-oriented journeys, Coinbase's audience taxonomy, Plasma's benefit-to-membership explanation, UBS's client-centered guidance, and Wealthfront's objective-led investment explanations. Official benchmark references: [Robinhood](https://invest.robinhood.com/), [Coinbase](https://www.coinbase.com/products), [Plasma](https://www.plasma.org/), [UBS](https://www.ubs.com/global/en/wealthmanagement.html), [Wealthfront](https://www.wealthfront.com/investing). These are references for communication principles, not authority for Neptlium offerings.


### Commercial experience completion

**TRANSITION — PR #310, NPT-WEB-002:** preserve the established Sovereign palette, NXN lockup, navigation and background template grammar. Use the canonical public offering register for an expressly inquiry-only financial-need directory on Solutions, and a separate editorial access comparison on /pricing. The comparison describes audience access and categories of commercial terms; it confers no membership, rate, concession, investment instrument, fee waiver or purchase permission. Keep commercial terms distinct from the authoritative finance catalog and avoid duplicating unmerged pricing decisions. All actual commercial claims require attributable, approved, versioned product terms and availability evidence before publication.

Use readable illustrative decision workflows, not synthetic customer balances, fabricated dashboards or simulated settlement evidence. Investment objectives distinguish function, time context and material risk, and mark costs and liquidity as unestablished for proposed concepts. The mobile comparison flows in a single reading column with minimum 44px actions, semantic landmarks and native links; larger displays may expand into columns. Subtle entry movement applies only where supported and reduced motion is off; all content stays visible without it. Validate full Web CI and browser QA, the exact protected Preview, and independent review before separate production authorization. Actual application demonstration screenshots require independent evidence and approved isolated-Customer test data.
