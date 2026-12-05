# Neptlium brand and asset authority

[Product naming](../product/HIERARCHY.md) governs the Neptlium master brand and product names. The [design system](DESIGN_SYSTEM.md) governs typography, colour, interactive iconography and motion. Executive direction governs public creative expression and approves changes to the corporate identity.

## Marks and distribution

| Asset               | Current source                                                                                            | Use                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Geometric N symbol | [NeptliumMark](../../packages/ui/src/shell/NeptliumMark.tsx)                                              | Canonical SVG geometry. The component provides teal, ink, paper and current-colour tones. |
| Mark and name       | [Shared identity components](../../packages/ui/src/components/Identity.tsx) and owning shell compositions | Preserve the rendered symbol’s proportions and readable Neptlium name.                    |
| Web icon            | [Web SVG](../../apps/web/public/icon.svg)                                                                 | Public favicon and application metadata asset.                                            |
| App icon            | [App SVG](../../apps/app/public/icon.svg)                                                                 | Customer application icon with its own background treatment.                              |

Use scalable SVG for digital marks and choose a tone with sufficient contrast on the actual background. Preserve the view box and proportions. Keep text or partner marks outside the mark’s clear space. At small sizes use the symbol and provide an accessible product name. Where adjacent text already names the mark, avoid duplicate announcements. Loading treatments should respect reduced motion and preserve accessible progress feedback.

Numeric clear space, minimum sizes, formal lockups, social exports and co-branding configurations need documented approval before becoming permanent specifications. The component’s default 22 px size describes a runtime default. Confirm usage rights and approval for partner marks. Keep co-branding legible and avoid layout or wording that implies an unverified relationship.

## Original asset strategy

Create custom Neptlium media by default. Use approved OpenAI image-generation capabilities within allocated API credits. Codex supports production planning, organization, optimization, integration and automation. Ripple, Stripe, Apple, Palantir, Vercel and BlackRock set a benchmark for visual quality and presentation. Use Neptlium-owned concepts and inputs with appropriate permissions.

Target premium institutional quality. Prefer photorealism where it serves the subject, natural light, credible materials and anatomy, restrained colour grading, editorial composition, and a coherent visual atmosphere. Compose for narrow and wide crops, preserve room for copy where needed, and retain high-resolution masters. Review for synthetic artefacts, distracting effects and inconsistent brand treatment.

## Media inventory

| Tracked family                                             | Use and evidence                                                                                                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Marketing WebP](../../apps/web/public/marketing)          | Corporate overview and product storytelling for Capital Account, Allocation, Intelligence and Treasury. Confirm the source and classification of each asset before new distribution. |
| [Investment imagery](../../apps/web/public/invest)         | Compute and power sector imagery used in editorial and investment content. Confirm rights and context before reuse.                                                                  |
| [Tidal Arc video and poster](../../apps/web/public/motion) | Editorial home background with a static alternative. See the [implementation record](../../apps/web/docs/TIDAL_ARC.md).                                                              |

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

Use the checked-in SVG icon links above for their stated distribution roles. The executive-approved geometric N replaces the former Flow Mark. Vector distribution masters are maintained in [brand assets](../../packages/ui/assets/brand). The preview wordmark is converted to vector outlines from Arimo Bold (Arial-compatible metrics), 19 units with 2.2 units tracking; custom optical refinement is not yet certified. The geometric emblem preserves the executive-approved 40-unit view box and exact filled paths. Proposed usage minimums are 16 CSS px for the emblem and 120 CSS px for horizontal lockups; reserve at least one quarter of the emblem width as external clear space. These usage thresholds require rendered certification. Dark and light horizontal and stacked masters are included. Publish approved vector exports as SVG and supply transparent PNGs where SVG is unsuitable, such as social upload and some email clients. Ship a usage sheet with background examples, approved clear space, minimum size and co-branding. Generate exports from the approved source and record the release revision alongside them. Keep the mark upright and proportional, with its approved filled geometry and approved tones.
