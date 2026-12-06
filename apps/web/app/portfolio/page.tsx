import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Portfolio — Neptlium',
  description: 'Understand portfolio structure, exposure, composition and change over time with calm financial context.',
  path: '/portfolio',
});

function PortfolioPageContent() {
  return <EditorialPage
    eyebrow="Portfolio"
    title="See what makes up your portfolio."
    lead="Understand composition, exposure and relationships as one financial position, without reducing the portfolio to a single performance number."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Allocation', href: '/allocation' }}
    plane="capital"
    art="capital-portfolio"
    blocks={[
      { kind: 'grid', eyebrow: 'Composition', title: 'Read the whole before the individual line items.', lead: 'Portfolio composition should make the shape of a financial position easy to grasp: what is central, what is concentrated, and how the parts relate.', items: [
        { title: 'Core', body: 'Primary exposures that define the broad structure.' },
        { title: 'Growth', body: 'Exposure that changes the portfolio’s character.' },
        { title: 'Reserve', body: 'Capital context that sits beside invested exposure.' },
        { title: 'Other', body: 'Smaller components that still matter to the whole.' },
      ] },
      { kind: 'rows', eyebrow: 'Exposure', title: 'See where the portfolio leans.', lead: 'Exposure becomes more useful when categories, companies and liquidity can be understood as relationships rather than isolated percentages.', tonal: true, items: [
        { title: 'Category relationship', body: 'Understand where multiple positions express a similar financial idea.' },
        { title: 'Concentration context', body: 'See where the structure depends more heavily on a smaller set of exposures.' },
        { title: 'Company relationship', body: 'Move from composition into the companies or assets behind it.', href: '/investments', link: 'Explore Investments' },
        { title: 'Liquidity relationship', body: 'Keep invested exposure and more liquid capital visible as distinct parts of the position.' },
      ] },
      { kind: 'steps', eyebrow: 'Change and activity', title: 'Understand what changed around the composition.', items: [
        { title: 'Composition', body: 'Exposure structure is reviewed as a whole.' },
        { title: 'Activity', body: 'Portfolio relationships change through recorded activity.' },
        { title: 'Context', body: 'The reason remains attached to the record.' },
      ] },
      { kind: 'statement', eyebrow: 'Portfolio to Allocation', title: 'Current structure is the starting point, not the recommendation.', plane: 'capital', body: ['Portfolio describes the composition. Allocation gives that composition an intentional target to review. Neptlium keeps present composition distinct from a modeled or intended arrangement.'], action: { label: 'See Allocation', href: '/allocation' } },
    ]}
    disclosure={`${DISCLOSURES.investment} ${DISCLOSURES.general}`}
  />;
}

export default function PortfolioPage() {
  return <><PortfolioPageContent /><PageContext route="/portfolio" /></>;
}
