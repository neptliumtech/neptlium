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
    lead="Explore what you hold, how the pieces fit together and what changes could mean for your financial objectives."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Allocation', href: '/allocation' }}
    plane="capital"
    art="capital-portfolio"
    blocks={[
      { kind: 'grid', eyebrow: 'Composition', title: 'Look beyond a single number.', lead: 'A portfolio is more than its total value. Consider the role of each holding, how much is concentrated in similar investments and what capital is available.', items: [
        { title: 'Core', body: 'Primary exposures that define the broad structure.' },
        { title: 'Growth', body: 'Exposure that changes the portfolio’s character.' },
        { title: 'Reserve', body: 'Capital context that sits beside invested exposure.' },
        { title: 'Other', body: 'Smaller components that still matter to the whole.' },
      ] },
      { kind: 'rows', eyebrow: 'Exposure', title: 'Understand how your investments relate.', lead: 'Exposure becomes more useful when categories, companies and liquidity can be understood as relationships rather than isolated percentages.', tonal: true, items: [
        { title: 'Category relationship', body: 'Understand where multiple positions express a similar financial idea.' },
        { title: 'Concentration context', body: 'See where the structure depends more heavily on a smaller set of exposures.' },
        { title: 'Company relationship', body: 'Move from composition into the companies or assets behind it.', href: '/investments', link: 'Explore Investments' },
        { title: 'Liquidity relationship', body: 'Keep invested exposure and more liquid capital visible as distinct parts of the position.' },
      ] },
      { kind: 'steps', eyebrow: 'Change and activity', title: 'Understand what changed around the composition.', items: [
        { title: 'Composition', body: 'Exposure structure is reviewed as a whole.' },
        { title: 'Activity', body: 'Review recorded activity to understand changes.' },
        { title: 'Context', body: 'Consider the context before drawing conclusions.' },
      ] },
      { kind: 'statement', eyebrow: 'Portfolio to Allocation', title: 'Current structure is the starting point, not the recommendation.', plane: 'capital', body: ['Portfolio describes the composition. Allocation gives that composition an intentional target to review. Neptlium keeps present composition distinct from a modeled or intended arrangement.'], action: { label: 'See Allocation', href: '/allocation' } },
    ]}
    disclosure={`${DISCLOSURES.investment} ${DISCLOSURES.general}`}
  />;
}

export default function PortfolioPage() {
  return <><PortfolioPageContent /><PageContext route="/portfolio" /></>;
}
