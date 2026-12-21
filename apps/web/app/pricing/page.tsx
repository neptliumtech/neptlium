import { PageContext } from '@/components/page-context';
import { createPageMetadata } from '@/lib/seo';
import { EditorialPage } from '@/components/editorial-page';
import { SITE } from '@/lib/content/site';

export const metadata = {
  ...createPageMetadata({
    title: 'Access and Availability | Neptlium',
    description: 'Current access information for the Neptlium platform.',
    path: '/pricing',
    index: false,
  }),
  robots: { index: false, follow: true },
};

function PageContent() {
  return <EditorialPage
    eyebrow="Access"
    title="Access, costs and terms."
    lead="Review the applicable access requirements and commercial terms before using a Neptlium service. Public pricing and allocation minimums have not been established."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Contact us', href: '/contact' }}
    aside={{ label: 'Before you begin', body: 'Confirm the services, eligibility and applicable terms for your needs before making a financial commitment.' }}
    blocks={[
      { kind: 'grid', eyebrow: 'Ways in', title: 'Choose how you begin.', items: [
        { title: 'Individuals', body: 'Account creation is available through the Neptlium application.', href: SITE.personalSignUpUrl, link: 'Create an account' },
        { title: 'Businesses', body: 'Treasury access is provided through the Treasury application for organizations that have been set up.', href: SITE.businessAppUrl, link: 'Treasury access' },
        { title: 'Organizations', body: 'Discuss organizational needs, eligibility and timing directly with Neptlium.', href: '/contact', link: 'Contact us' },
      ] },
      { kind: 'rows', eyebrow: 'Boundaries', title: 'What an account does and does not mean.', tonal: true, items: [
        { title: 'Capability boundaries', body: 'An account does not imply custody, execution or production asset availability.' },
        { title: 'Memberships, offers and concessions', body: 'No public membership price, introductory discount, cashback or promotional reward is offered on this page. Review the actual applicable terms before accepting any offer.' },
        { title: 'Investment costs and risks', body: 'Investment research is educational. Proposed investment families are not purchasable products, and their pricing, minimums and liquidity terms have not been established.', href: '/investments#plans', link: 'Explore investment objectives' },
        { title: 'Terms and eligibility', body: 'Confirm jurisdiction, available services and any fees before committing capital or initiating a payment.', href: '/terms', link: 'Read terms' },
      ] },
    ]}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/pricing" /></>;
}
