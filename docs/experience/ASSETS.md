# Neptlium brand and asset authority

[Product naming](../product/HIERARCHY.md) governs the Neptlium master brand and product names. The [design system](DESIGN_SYSTEM.md) governs typography, colour, interactive iconography and motion. Executive direction governs public creative expression and approves changes to the corporate identity.

## Marks and distribution

| Asset               | Current source                                                                                            | Use                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Three-stroke symbol | [NeptliumMark](../../packages/ui/src/shell/NeptliumMark.tsx)                                              | Canonical SVG geometry. The component provides teal, ink, paper and current-colour tones. |
| Mark and name       | [Shared identity components](../../packages/ui/src/components/Identity.tsx) and owning shell compositions | Preserve the rendered symbol’s proportions and readable Neptlium name.                    |
| Web icon            | [Web SVG](../../apps/web/public/icon.svg)                                                                 | Public favicon and application metadata asset.                                            |
| App icon            | [App SVG](../../apps/app/public/icon.svg)                                                                 | Customer application icon with its own background treatment.                              |

Use scalable SVG for digital marks and choose a tone with sufficient contrast on the actual background. Preserve the view box and proportions. Keep text or partner marks outside the mark’s clear space. At small sizes use the symbol and provide an accessible product name. Where adjacent text already names the mark, avoid duplicate announcements. Loading treatments should respect reduced motion and preserve accessible progress feedback.

Numeric clear space, minimum sizes, formal lockups, social exports and co-branding configurations need documented approval before becoming permanent specifications. The component’s default 22 px size describes a runtime default. Confirm usage rights and approval for partner marks. Keep co-branding legible and avoid layout or wording that implies an unverified relationship.

## Media inventory

| Tracked family                                             | Use and evidence                                                                                                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Marketing WebP](../../apps/web/public/marketing)          | Corporate overview and product storytelling for Capital Account, Allocation, Intelligence and Treasury. Confirm the source and classification of each asset before new distribution. |
| [Investment imagery](../../apps/web/public/invest)         | Compute and power sector imagery used in editorial and investment content. Confirm rights and context before reuse.                                                                  |
| [Tidal Arc video and poster](../../apps/web/public/motion) | Editorial home background with a static alternative. See the [implementation record](../../apps/web/docs/TIDAL_ARC.md).                                                              |

Keep visual work inside its owning asset directory. Use descriptive, stable filenames. Record the original, owner, source, license or permission, attribution, asset class, intended placements and replacement history. The table inventories tracked families. Rights and provenance for individual files require source records.

## Art direction and usage

| Subject                           | Emphasis                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Corporate presence                | Institutional architecture and restrained compositions with space for editorial text.                               |
| People and culture                | Authentic leadership, teams and collaboration where release rights are documented.                                  |
| Global commerce                   | Real infrastructure, trade, payments and international business context.                                            |
| Treasury and financial operations | Credible operating environments and recognizable workflow detail.                                                   |
| Capital and markets               | Institutional context and useful scale without implying returns or assets under management.                         |
| Technology and intelligence       | Infrastructure, data and security with legible spatial structure.                                                   |
| Product                           | Verified screenshots or approved conceptual work. Remove customer data and clarify illustrative state where needed. |
| Editorial                         | Topic-led crops for articles, events, social previews and announcements.                                            |

Preserve meaningful subjects at mobile and desktop crops. Set aspect ratio and dimensions to avoid layout shifts, use compressed responsive formats and defer below-fold media. Write descriptive alt text for informative images and empty alt text for decorative ones. Distinguish authentic corporate photography, licensed stock, generated concepts and actual product screenshots in the asset record. Generated concepts may illustrate an idea without representing actual personnel, locations, customers or partnerships.

## Brand downloads

Use the checked-in SVG icon links above for their stated distribution roles. A broader brand download set needs an approved primary lockup, symbol, monochrome variants and usage terms. Publish approved vector exports as SVG and supply transparent PNGs where SVG is unsuitable, such as social upload and some email clients. Ship a usage sheet with background examples, approved clear space, minimum size and co-branding. Generate exports from the approved source and record the release revision alongside them. Keep the mark upright and proportional, with its original stroke geometry and approved tones.
