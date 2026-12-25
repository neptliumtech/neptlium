import { PageContext } from '@/components/page-context';
import type { Metadata } from 'next';
import { EditorialPage } from '@/components/editorial-page';
import { SITE } from '@/lib/content/site';

export const metadata: Metadata = {
  title: 'Membership and pricing | Neptlium',
  description: 'The approved Neptlium annual membership structure in USD. Membership is not yet available to purchase and no payment is taken.',
  alternates: { canonical: '/pricing' },
  robots: { index: false, follow: true },
};

// NXN-COM-001: approved annual USD catalog. Purchases are not enabled.
const plans = [
  { title: 'Essential', body: 'No payment required.' },
  { title: 'Premium', body: '$600 per year.' },
  { title: 'Private', body: '$1,500 per year.' },
  { title: 'Signature', body: '$2,500 per year.' },
  { title: 'Institutional', body: 'Separately contracted.' },
] as const;

function PageContent() {
  return <EditorialPage
    eyebrow="Membership"
    title="Membership and pricing."
    lead="Neptlium has set an annual membership structure in US dollars. Membership is not yet available to purchase, and no payment is taken today."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Contact us', href: '/contact' }}
    aside={{ label: 'Availability', body: 'Paid membership is not yet available. No plan can be purchased on this website or in the app.' }}
    blocks={[
      { kind: 'grid', eyebrow: 'Annual membership', title: 'Five levels of membership.', lead: 'Prices are annual, in USD. Applicable taxes will be confirmed before paid membership becomes available.', items: plans },
      { kind: 'rows', eyebrow: 'What membership means', title: 'Membership is not an investment service.', tonal: true, items: [
        { title: 'No custody or execution', body: 'Membership does not provide custody, investment execution or automatic returns, and it is not a way to release funds.' },
        { title: 'Eligibility is separate', body: 'Your investment eligibility and objectives are assessed separately from membership.' },
        { title: 'Existing accounts', body: 'Existing accounts are not moved to a paid plan automatically.' },
      ] },
      { kind: 'grid', eyebrow: 'Ways in', title: 'Choose how you begin.', items: [
        { title: 'Individuals', body: 'Create a Neptlium Capital account. Essential requires no payment.', href: SITE.personalSignUpUrl, link: 'Create an account' },
        { title: 'Businesses', body: 'Treasury access is provided through the Treasury application for organizations that have been set up.', href: SITE.businessAppUrl, link: 'Treasury access' },
        { title: 'Organizations', body: 'Institutional membership is agreed directly with Neptlium.', href: '/contact#institutional', link: 'Contact us' },
      ] },
    ]}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/pricing" /></>;
}
