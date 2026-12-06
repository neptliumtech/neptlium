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
    title="Move money with context."
    lead="Shape payment intent around the recipient, purpose, policy and authority that should remain visible from creation through the operating record."
    primary={{ label: 'Contact us', href: '/contact' }}
    secondary={{ label: 'Treasury access', href: SITE.businessAppUrl }}
    plane="platinum"
    art="treasury"
    blocks={[
      { kind: 'rows', eyebrow: 'Create a payment', title: 'Start with intent, not a transaction ID.', lead: 'Capture the recipient, purpose and business context before the workflow asks anyone to authorize movement.', items: [
        { title: 'Counterparty context', body: 'Payment review is stronger when the recipient relationship, destination context and recent changes are visible beside the request.' },
        { title: 'Policy preflight', body: 'Policy can shape the review without pretending to make the decision. Keep thresholds, destination context and exception signals legible before authorization.' },
        { title: 'Approvals', body: 'Make authority explicit, preserve separation of duties and keep the approval record attached to the intent that was actually reviewed. Approval records the decision. It does not imply submission or settlement.' },
      ] },
      { kind: 'steps', eyebrow: 'Status and progression', title: 'One lifecycle. Distinct states.', lead: 'The interface should show progression without promising speed or collapsing evidence.', tonal: true, items: [
        { title: 'Intent', body: 'Payment context captured.' },
        { title: 'Authorized', body: 'Decision recorded.' },
        { title: 'Submitted', body: 'Downstream movement state.' },
        { title: 'Confirmed', body: 'Provider or network evidence.' },
        { title: 'Reconciled', body: 'Record matched to authority.' },
      ] },
      { kind: 'statement', eyebrow: 'Evidence and exceptions', title: 'Every payment should carry its authority with it.', plane: 'institutional', body: ['Preserve what changed, who reviewed it and which evidence belongs to each lifecycle state. Exceptions should return to review instead of disappearing into a generic “complete” state.'], action: { label: 'Explore Treasury', href: '/treasury' } },
    ]}
    disclosure={DISCLOSURES.business}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/payments" /></>;
}
