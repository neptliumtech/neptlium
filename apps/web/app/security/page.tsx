import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Security: Access, Permissions and Financial Records | Neptlium',
  description: 'How Neptlium protects account access, separates signing in from permission to act and keeps financial records reviewable, without overstating unverified controls.',
  path: '/security',
});

const controls = [
  { title: 'Account access', body: 'Your sign-in protects access to your account. It is kept separate from the permissions needed to move money or change financial details.' },
  { title: 'Permissions', body: 'Sensitive actions are checked against ownership, role, policy and the current state of the account before they can proceed.' },
  { title: 'Financial records', body: 'Your browser can send a request. Balances, payments and settlement are recorded and confirmed by Neptlium systems, never by the page you are viewing.' },
  { title: 'Partner information', body: 'Information from banks, payment networks and other partners is checked before it is treated as part of your financial record.' },
  { title: 'Data protection', body: 'Sensitive credentials never sit in website or app code. If a required safeguard is unavailable, the action stops rather than proceeding without it.' },
  { title: 'Audit trail', body: 'Important actions are recorded so they can be attributed and reviewed later, with records, partner confirmations and reconciliation each keeping their own meaning.' },
] as const;

function SecurityPageContent() {
  return <EditorialPage
    eyebrow="Security"
    title="Control starts with clear permissions."
    lead="Signing in shows who you are. What you are allowed to do, and what has actually happened to your money, are confirmed separately and recorded."
    primary={{ label: 'Report a concern', href: '/contact' }}
    secondary={{ label: 'Trust and responsibility', href: '/trust' }}
    plane="institutional"
    aside={{ label: 'Our principle', body: 'Signing in confirms your identity. It does not, by itself, allow money to move.' }}
    blocks={[
      { kind: 'statement', eyebrow: 'Core principle', title: 'Signing in is not the same as permission to act.', body: ['Signing in confirms who is present. Before anything consequential happens, Neptlium checks whether that person may take that specific action, on that account, at that moment. Financial records are kept on Neptlium systems, not decided by what a screen displays.', 'That is why a request, an approval, a submitted payment and a settled, reconciled payment are always shown as different stages.'] },
      { kind: 'grid', eyebrow: 'How we protect accounts', title: 'Protection is a set of safeguards, not a slogan.', tonal: true, items: controls },
      { kind: 'steps', eyebrow: 'Payment stages', title: 'Seeing a payment is not the same as completing it.', items: [
        { title: 'Requested', body: 'Someone with access asks for an action.' },
        { title: 'Approved', body: 'The right people and checks have allowed it.' },
        { title: 'Submitted', body: 'It has been sent for processing.' },
        { title: 'Settled', body: 'There is confirmation that the money moved.' },
        { title: 'Reconciled', body: 'The movement matches Neptlium records.' },
      ] },
      { kind: 'rows', eyebrow: 'Reporting a concern', title: 'Tell us when something looks wrong.', tonal: true, items: [
        { title: 'How we handle sensitive systems', body: 'Privileged credentials and partner keys are kept on protected server systems. This page describes only safeguards we can stand behind; it does not turn internal design intentions into external security certifications.' },
        { title: 'Report a security concern', body: 'Use the Neptlium contact route and never include passwords, private keys, one-time codes or other sensitive credentials in a first message.', href: '/contact', link: 'Contact Neptlium' },
      ] },
    ]}
  />;
}

export default function SecurityPage() {
  return <><SecurityPageContent /><PageContext route="/security" /></>;
}
