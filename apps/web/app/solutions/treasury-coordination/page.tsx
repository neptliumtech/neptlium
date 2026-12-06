import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Treasury Coordination — Neptlium', description: 'Look ahead to your business’s financial needs.', path: '/solutions/treasury-coordination' });

function PageContent() {
  return <EditorialPage
    eyebrow="Financial operations"
    title="Look ahead to your business’s financial needs."
    lead="Consider current resources, upcoming commitments and the people responsible for them in one financial picture."
    primary={{ label: 'Contact us', href: '/contact#treasury' }}
    secondary={{ label: 'Treasury access', href: SITE.businessAppUrl }}
    art="treasury-operations"
    blocks={[
      { kind: 'steps', eyebrow: 'Coordination', title: 'Understand what needs attention and when.', items: [
        { title: 'See readiness early.', body: 'Understand what is available, committed, required and projected before pressure becomes urgency.' },
        { title: 'Coordinate around timing.', body: 'Keep liquidity and funding context connected to the obligations, entities and portfolio activity that create demand.' },
        { title: 'Keep responsibilities clear.', body: 'Planning helps teams identify what to review. It does not authorize a payment or move funds.' },
      ] },
      { kind: 'grid', eyebrow: 'Neptlium Treasury', title: 'Continue into the business journey.', tonal: true, items: [
        { title: 'Treasury', body: 'Business finances, liquidity and operating context together.', href: '/treasury', link: 'Explore Treasury' },
        { title: 'Payments', body: 'Payment intent, counterparties, approvals and records kept distinct.', href: '/payments', link: 'Explore Payments' },
        { title: 'Security', body: 'How identity, authorization and financial authority are separated.', href: '/security', link: 'Read about security' },
      ] },
    ]}
    disclosure={DISCLOSURES.business}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/solutions/treasury-coordination" /></>;
}
