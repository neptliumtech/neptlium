import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Insights — Capital, Markets and Operating Context | Neptlium',
  description: 'Neptlium Insights organizes clear thinking about capital, companies, treasury, markets, risk and financial operations without inventing publication volume.',
  path: '/insights',
  index: false,
});

const domains = [
  { title: 'Personal capital', body: 'Frameworks for understanding liquidity, concentration, allocation and the role each part of a portfolio is meant to play.' },
  { title: 'Business finance', body: 'Clearer ways to think about operating cash, obligations, funding decisions and financial visibility inside a company.' },
  { title: 'Treasury', body: 'Context for liquidity, reserves, timing, movement and the controls that sit around consequential financial actions.' },
  { title: 'Markets & companies', body: 'Ways to separate observable facts, changing conditions and interpretation when assessing companies and market structure.' },
  { title: 'Risk & control', body: 'Practical thinking about authority, evidence, operational risk and the difference between an event being visible and being final.' },
  { title: 'Product thinking', body: 'How Neptlium reasons about financial software, product boundaries and the representation of uncertainty and state.' },
] as const;

function InsightsPageContent() {
  return <EditorialPage
    eyebrow="Neptlium Insights"
    title="Ideas for seeing capital more clearly."
    lead="Editorial context for understanding capital, financial systems, companies, treasury, markets, risk and the decisions that connect them."
    primary={{ label: 'Investor education', href: '/learn' }}
    secondary={{ label: 'Security and authority', href: '/security' }}
    plane="paper"
    aside={{ label: 'Current library', body: 'Substantive authored Insights are not yet published.' }}
    blocks={[
      { kind: 'statement', eyebrow: 'Editorial standard', title: 'Publish when there is something worth understanding.', tonal: true, body: ['Rather than fill this space with invented authors, dates or market commentary, Neptlium keeps the editorial structure visible and waits for original work that can be dated, sourced and reviewed on its own merits.'] },
      { kind: 'grid', eyebrow: 'Editorial domains', title: 'What should become easier to understand?', lead: 'Each domain is defined by a recurring financial question, not by a need to populate a content grid.', items: domains },
      { kind: 'statement', eyebrow: 'Reading standard', title: 'Fact, evidence and interpretation should not blur together.', plane: 'institutional', body: ['Neptlium Insights is designed to distinguish reported facts, system states, model output, scenarios, estimates and editorial interpretation. That separation matters most when a subject is uncertain or financially consequential.'], action: { label: 'Start with Learn', href: '/learn' } },
    ]}
    disclosure={DISCLOSURES.general}
  />;
}

export default function InsightsPage() {
  return <><InsightsPageContent /><PageContext route="/insights" /></>;
}
