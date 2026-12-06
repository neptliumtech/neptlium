import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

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
        { title: 'Capital operating systems', body: 'Work in this area may examine how portfolio context, liquidity, capital movement and governance interact across institutional workflows, with particular attention to state, evidence and authority boundaries.' },
        { title: 'Treasury and allocation', body: 'Research may consider how liquidity, funding requirements, capital intent, scenario design and review processes affect one another without treating modeling as execution or analysis as advice.' },
        { title: 'Financial state and evidence', body: 'A core research concern is how systems distinguish provider-reported, internally canonical, derived, modeled and consequential information, and how those distinctions affect operational decision quality.' },
        { title: 'Infrastructure and governance risk', body: 'Research may examine dependencies across providers, permissions, service boundaries and lifecycle controls where the underlying evidence supports a substantive analysis.' },
      ] },
      { kind: 'statement', eyebrow: 'Publication standard', title: 'Research grounded in evidence.', plane: 'institutional', body: ['Substantive dated research publications are not yet available. The thematic collections and learning guides offer educational context today; they do not represent investment products or recommendations.'], action: { label: 'Explore learning guides', href: '/learn' } },
    ]}
    disclosure={DISCLOSURES.general}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/research" /></>;
}
