import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Treasury Coordination — Neptlium', description: 'Keep liquidity visible before it becomes urgent.', path: '/solutions/treasury-coordination' });

function PageContent() {
  return <EditorialPage
    eyebrow="Financial operations"
    title="Keep liquidity visible before it becomes urgent."
    lead="Coordinate available capital, obligations, timing and funding requirements without losing the operating context around them."
    primary={{ label: 'Contact us', href: '/contact' }}
    secondary={{ label: 'Treasury access', href: SITE.businessAppUrl }}
    art="treasury"
    blocks={[
      { kind: 'steps', eyebrow: 'Coordination', title: 'Readiness, timing and authority in one place.', items: [
        { title: 'See readiness early.', body: 'Understand what is available, committed, required and projected before pressure becomes urgency.' },
        { title: 'Coordinate around timing.', body: 'Keep liquidity and funding context connected to the obligations, entities and portfolio activity that create demand.' },
        { title: 'Preserve authority.', body: 'A coordinated treasury view can inform action while keeping review and authorization distinct from the visibility that preceded them.' },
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
