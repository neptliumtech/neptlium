import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({ title: 'Research — Neptlium', description: 'A publication surface reserved for substantive, dated Neptlium research on capital operating systems, allocation, treasury, governance and infrastructure risk when verified work is available.', path: '/research', index: false });

function PageContent() {
  return <EditorialPage
    eyebrow="Research"
    title="A deeper look at the questions behind finance."
    lead="Our research direction explores capital, markets, business finances and responsible financial technology. Read the thematic investment collections or begin with our educational guides."
    primary={{ label: 'Read investment research', href: '/investments' }}
    secondary={{ label: 'Learn the foundations', href: '/learn' }}
    art="institutional"
    blocks={[
      { kind: 'rows', eyebrow: 'Focus areas', title: 'Where research may add understanding.', items: [
        { title: 'How capital is managed', body: 'Work in this area may examine how portfolios, liquidity, money movement and oversight interact, with particular attention to who can act and what evidence supports each decision.' },
        { title: 'Treasury and allocation', body: 'Research may consider how liquidity, funding requirements, capital intent, scenario design and review processes affect one another without treating modeling as execution or analysis as advice.' },
        { title: 'Knowing what is confirmed', body: 'A core research concern is how to tell reported, recorded, calculated and modeled financial information apart, and how those differences affect the quality of decisions.' },
        { title: 'Partners, permissions and risk', body: 'Research may examine how reliance on financial partners, access permissions and internal controls affects risk, where the underlying evidence supports a substantive analysis.' },
      ] },
      { kind: 'statement', eyebrow: 'Publication standard', title: 'Research grounded in evidence.', plane: 'institutional', body: ['Substantive dated research publications are not yet available. The thematic collections and learning guides offer educational context today; they do not represent investment products or recommendations.'], action: { label: 'Explore learning guides', href: '/learn' } },
    ]}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/research" /></>;
}
