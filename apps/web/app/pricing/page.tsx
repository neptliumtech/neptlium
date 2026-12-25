import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { membershipCatalog, membershipPriceLabel } from '@neptlium/config/membership-catalog';
import { SITE } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';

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
    title="Access and pricing."
    lead="Explore the planned membership structure and how to get in touch. Membership purchases and billing are unavailable."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Contact us', href: '/contact' }}
    aside={{ label: 'Membership availability', body: 'Pricing is in US dollars. Eligibility, availability and applicable terms will be confirmed before enrollment.' }}
    blocks={[
      { kind: 'rows', eyebrow: 'Planned memberships', title: 'Membership options.', items: membershipCatalog.plans.map(({ name, priceMinor }) => ({ title: name, body: membershipPriceLabel(priceMinor) })) },
      { kind: 'grid', eyebrow: 'Ways in', title: 'Choose how you begin.', items: [
        { title: 'Individuals', body: 'Account creation is available through the Neptlium application.', href: SITE.personalSignUpUrl, link: 'Create an account' },
        { title: 'Businesses', body: 'Treasury access is provided through the Treasury application for organizations that have been set up.', href: SITE.businessAppUrl, link: 'Treasury access' },
        { title: 'Organizations', body: 'Discuss organizational needs, eligibility and timing directly with Neptlium.', href: '/contact', link: 'Contact us' },
      ] },
      { kind: 'rows', eyebrow: 'Boundaries', title: 'Account access and financial services.', tonal: true, items: [
        { title: 'Capability boundaries', body: 'An account does not imply custody, execution or production asset availability.' },
        { title: 'Product truth', body: 'Terms and availability are published only when they are established.' },
      ] },
    ]}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/pricing" /></>;
}
