import { ProductNavigation } from '@/components/product-navigation';
import { ProductExperienceSection } from '@/components/product-experience-section';
import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Payments',
  description: 'Create governed payment intent with counterparty, policy, approval, authorization, progression and record context kept distinct.',
  path: '/payments',
});

function PageContent() {
  return <EditorialPage
    eyebrow="Treasury · Payments"
    title="Bring clarity to every payment."
    lead="Explore a business payment workflow designed around who needs to be paid, why, who reviews the request and what happens next."
    primary={{ label: 'Contact us', href: '/contact#treasury' }}
    secondary={{ label: 'Treasury access', href: SITE.businessAppUrl }}
    plane="platinum"
    art="treasury-payments"
    blocks={[
      { kind: 'rows', eyebrow: 'Create a payment', title: 'Start with who, what and why.', lead: 'Consider the recipient, amount, purpose and business context before any payment is approved.', items: [
        { title: 'Recipient details', body: 'Payment review is stronger when the recipient relationship, destination context and recent changes are visible beside the request.' },
        { title: 'Checks before approval', body: 'Review the payment against the business’s requirements and resolve any missing information before it is authorized.' },
        { title: 'Approvals', body: 'Make authority explicit, preserve separation of duties and keep the approval record attached to the intent that was actually reviewed. Approval records the decision. It does not imply submission or settlement.' },
      ] },
      { kind: 'steps', eyebrow: 'Status and progression', title: 'Know where a payment stands.', lead: 'The interface should show progression without promising speed or collapsing evidence.', tonal: true, items: [
        { title: 'Intent', body: 'Payment context captured.' },
        { title: 'Authorized', body: 'Decision recorded.' },
        { title: 'Submitted', body: 'The request was sent for processing.' },
        { title: 'Confirmed', body: 'A confirmation was received.' },
        { title: 'Reconciled', body: 'The payment was matched to the business record.' },
      ] },
      { kind: 'statement', eyebrow: 'Evidence and exceptions', title: 'Keep the payment and its context together.', plane: 'institutional', body: ['Preserve what changed, who reviewed it and which evidence belongs to each lifecycle state. Exceptions should return to review instead of disappearing into a generic “complete” state.'], action: { label: 'Explore Treasury', href: '/treasury' } },
    ]}
    disclosure={DISCLOSURES.business}
  />;
}

export default function Page() {
  return <>
    <ProductNavigation route="/payments" /><PageContent /><ProductExperienceSection mode="payments" /><PageContext route="/payments" /></>;
}
