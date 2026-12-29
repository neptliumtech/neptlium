# Neptlium brand and asset authority

[Product naming](../product/HIERARCHY.md) governs the Neptlium master brand and product names. The [design system](DESIGN_SYSTEM.md) governs typography, colour, interactive iconography and motion. Executive direction governs public creative expression and approves changes to the corporate identity.

## Marks and distribution

| Asset | Canonical source | Use |
| --- | --- | --- |
| NXN Sovereign geometric emblem | [Vector geometry](../../packages/ui/src/shell/brandGeometry.ts) | Owner-approved compact, inclined silhouette with stepped shoulders, a narrow upper slit and an asymmetric lower notch. |
| Custom wordmark | [NeptliumMark and NeptliumWordmark](../../packages/ui/src/shell/NeptliumMark.tsx) | Solid custom uppercase vector letterforms, weighted for compact sizes; no runtime font substitution or stroke effects. |
| Distribution masters | [NXN asset family](../../packages/ui/assets/brand) | Horizontal, stacked, standalone, monochrome, Titanium bronze and app icon versions (legacy file names retain compatibility). |
| Product favicons | [Deterministic generator](../../scripts/generate-brand-assets.mjs) | Identical icon across Web, App, Treasury, Pay, Admin, Docs and Status. |

**Provenance:** The owner-supplied reference image (1000030759.png, confirmed 2026-12-05) is the authoritative emblem silhouette. Its outline is reconstructed as a single vector path; earlier geometric explorations, including PR #201, do not supersede this reference. The static homepage architecture is original conceptual artwork adapted from the sovereign geometry reference board; it is distinct from the canonical vector emblem. Verify derivatives with `node scripts/generate-brand-assets.mjs --check`.

Use scalable SVG for digital marks and choose a tone with sufficient contrast on the actual background. Preserve the view box and proportions. Keep text or partner marks outside the mark’s clear space. At small sizes use the symbol and provide an accessible product name. Where adjacent text already names the mark, avoid duplicate announcements. Loading treatments should respect reduced motion and preserve accessible progress feedback.

Numeric clear space, minimum sizes, formal lockups, social exports and co-branding configurations need documented approval before becoming permanent specifications. The component’s default 22 px size describes a runtime default. Confirm usage rights and approval for partner marks. Keep co-branding legible and avoid layout or wording that implies an unverified relationship.

The public footer uses monochrome third-party platform marks solely to identify their respective destinations. The seven outlines are sourced from [Simple Icons](https://github.com/simple-icons/simple-icons) (individual source blob SHAs in `apps/web/components/social-icon.tsx`); preserve their geometry and use the existing semantic foreground colors. These marks identify links and do not imply endorsement or partnership.

## Original asset strategy

Create custom Neptlium media by default. Use approved OpenAI image-generation capabilities within allocated API credits. Codex supports production planning, organization, optimization, integration and automation. Ripple, Stripe, Apple, Palantir, Vercel and BlackRock set a benchmark for visual quality and presentation. Use Neptlium-owned concepts and inputs with appropriate permissions.

Target premium institutional quality. Prefer photorealism where it serves the subject, natural light, credible materials and anatomy, restrained colour grading, editorial composition, and a coherent visual atmosphere. Compose for narrow and wide crops, preserve room for copy where needed, and retain high-resolution masters. Review for synthetic artefacts, distracting effects and inconsistent brand treatment.

## Media inventory

| Tracked family                                             | Use and evidence                                                                                                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Marketing WebP](../../apps/web/public/marketing)          | Corporate overview and product storytelling for Capital Account, Allocation, Intelligence and Treasury. Confirm the source and classification of each asset before new distribution. |
| [Investment imagery](../../apps/web/public/marketing/sovereign)         | Five distinct conceptual industry scenes used in editorial and investment content. Consult the editorial manifest before reuse.                                                                  |
| [Sovereign backdrop](../../apps/web/components/sovereign-backdrop.tsx) | Static full-bleed architectural artwork adapted from the sovereign geometry board, with responsive crops, a protected copy zone and no motion. It is decorative, never an alternative logo. See the editorial manifest for provenance. |
| [Solution editorial art](../../apps/web/components/solution-art.tsx) | Responsive, static conceptual artwork for Capital, Treasury, Institutional and Company. See the [pilot manifest](../../apps/web/assets/sovereign-editorial/manifest.json) for provenance, masters, variants and approval state. Replaces the two procedural solution illustrations in the candidate; no change to the canonical emblem. |

The table inventories existing tracked families. Verify each existing file’s provenance before extending its usage. Purchased stock licences are unnecessary for original production. Third-party inputs and marks still require applicable permissions.

## Collection and art direction

| Family                    | Coverage                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Corporate presence        | Architecture, headquarters and office concepts, institutional interiors and boardrooms                    |
| People and culture        | Executive concepts, professional workers, collaboration and workplace culture                             |
| Events and communications | Conferences, presentations, editorial features and corporate announcements                                |
| Commerce and operations   | Global trade, payments infrastructure, treasury and financial operations                                  |
| Capital and technology    | Institutional markets, investments, wealth infrastructure, digital assets, fintech, data and intelligence |
| Product and brand         | Illustrations, conceptual product views, abstract compositions and website heroes                         |
| Distribution and motion   | Social and Open Graph variants, brand video and motion assets, with still posters                         |

Generated offices, staff, executives and events are conceptual. Use authorized likenesses for actual executive portraits. Keep copy, captions and placement accurate so fictional people, facilities and events cannot be mistaken for real Neptlium operations, customers or partners. Public Web may use approved concepts independently of backend readiness. Distinguish screenshots of implemented products from conceptual illustrations.

## Provenance and delivery

Maintain one collection manifest alongside the existing owning asset structure. Record asset ID, category, creation method, model where known, creation date, original source, intended use, executive approval, applicable restrictions, and master and derivative paths. Record rights and attribution where relevant and distinguish original generation, procedural artwork, documentary material, and actual screenshots. Check the [OpenAI Services Agreement](https://openai.com/policies/services-agreement/) and [Usage Policies](https://openai.com/policies/usage-policies/) applicable to the generation workflow. Respect intellectual property, privacy and likeness rights. Generated outputs may be similar to other outputs. Assess exclusivity and copyright separately before making ownership claims.

Keep masters outside deployable public paths in an approved source location. Reuse Web’s existing marketing, investment and motion locations for optimized files where they fit. Use descriptive kebab-case IDs and consistent suffixes for responsive, appearance and poster variants. Share a single source for reused assets. Store crop, dimensions, format and placement metadata in the manifest. Strip sensitive metadata from public derivatives while preserving relevant provenance. Use compressed responsive WebP or equivalent image formats, explicit dimensions, deferred below-fold loading, and informative alt text or empty alt text for decorative media. Verify overlays and theme-dependent variants against the design system. Update consuming components and manifest references together when replacing assets. Retire stale derivatives after verifying references and retaining the master and provenance record.

## Separate original asset production gate

1. Audit existing assets and placements. Create a shot list by collection family, with dimensions, crops, themes, placement intent and documentary or conceptual classification. Approve a pilot brief and select representative corporate, people, product and motion concepts.
2. Before generation, record the approved generation tools, maximum spend, maximum variants and retry allowance per batch. Track consumption and stop at the first limit. Present pilot selects for executive review before expanding the collection.
3. Curate the approved masters, register provenance, then export optimized variants and motion posters. Check anatomy, materials, brand consistency, misleading details, responsiveness, contrast and accessibility.
4. Integrate approved assets in a separate change. Check component references, file sizes and load behavior, static Web builds, mobile and desktop rendering, light and dark treatments when relevant, and reduced-motion fallbacks. Supply approved selects, the manifest, asset paths, validation evidence and a replacement or rollback record for review.

## Brand downloads

The public brand library is at `/company/brand`. The generated [distribution directory](../../apps/web/public/brand) contains primary horizontal and stacked lockups, monochrome lockups, standalone wordmark and emblem variants, primary and alternative app icons in SVG and PNG, and 16/32/64/128/180/192/512 pixel PNG icons. Its manifest records dimensions and raster checksums. Generate and verify from the approved geometry with `node scripts/generate-brand-assets.mjs` and `node scripts/generate-brand-assets.mjs --check` after installing the Web workspace dependencies. The same generator uses the locked Sharp dependency of Next.js for the raster exports. Clear space: one-quarter of emblem height; use the standalone icon below 120 CSS pixels of lockup width. Do not recolour, distort or imply unauthorized endorsement.

The editorial expansion introduces five research-specific industry scenes and four Capital discovery scenes. The asset manifest records original generation ids, full-resolution high-quality WebP masters and two responsive WebP derivatives per scene. The original generated PNGs were retained separately. No image constitutes documentary evidence of a real facility or customer.


NXS-SOVEREIGN-003: the approved Titanium palette replaces previous teal brand tones. The legacy `teal` and `ion` export names and corresponding distribution paths are retained for existing links, but resolve to contrast-safe bronze and Champagne respectively. The emblem outline, wordmark paths, viewboxes and icon geometry remain unchanged. Generated asset acceptance does not certify a deployed surface.

Architectural art is a decorative, full-bleed CSS background, not a foreground image or dashboard evidence. Use responsive 640/1280 derivatives, a canvas wash to protect copy, and neutral Titanium treatment; distinguish schematic workflows from authenticated product screenshots.
