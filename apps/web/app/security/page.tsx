import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Security — Authority, Access and Financial Control | Neptlium',
  description: 'How Neptlium separates identity, authorization, financial authority, provider evidence, data boundaries and auditability without overstating unsupported controls.',
  path: '/security',
});

const controls = [
  { title: 'Identity & access', body: 'Authenticated identity establishes who is present. Session and account boundaries are handled separately from permission to create a financial consequence.' },
  { title: 'Authorization', body: 'Ownership, role, policy and current resource state are evaluated on trusted server boundaries for sensitive operations.' },
  { title: 'Financial authority', body: 'A browser can express intent. It is not the authority that decides canonical financial state, execution or settlement.' },
  { title: 'Provider boundaries', body: 'External execution or infrastructure systems remain outside browser authority. Provider observations are treated as evidence until the responsible domain process validates their meaning.' },
  { title: 'Data protection', body: 'Privileged credentials and service-level secrets stay outside public client code. Missing trusted configuration should fail closed rather than simulate capability.' },
  { title: 'Audit & evidence', body: 'Important actions and state transitions are designed to remain attributable and reviewable while audit records, ledger records, provider evidence and reconciliation retain distinct meanings.' },
] as const;

function SecurityPageContent() {
  return <EditorialPage
    eyebrow="Security"
    title="Control starts with clear authority."
    lead="Neptlium reduces ambiguity by separating authenticated access, authorization, financial authority, external evidence and canonical financial state."
    primary={{ label: 'Report a concern', href: '/contact' }}
    secondary={{ label: 'Trust and responsibility', href: '/trust' }}
    plane="institutional"
    aside={{ label: 'Boundary', body: 'Authentication proves identity. It never grants financial authority by itself.' }}
    blocks={[
      { kind: 'statement', eyebrow: 'Core principle', title: 'Login does not equal financial authority.', body: ['Authentication answers who is present. Authorization asks whether that principal may perform a particular action in the current context. Financial authority goes further: consequential state belongs to governed server-side systems, not to what a browser renders or requests.', 'This separation is deliberate because visible, approved, submitted, settled and reconciled are different states.'] },
      { kind: 'grid', eyebrow: 'Control model', title: 'Protection is a set of boundaries, not a slogan.', tonal: true, items: controls },
      { kind: 'steps', eyebrow: 'Financial integrity', title: 'Evidence does not become finality by being visible.', items: [
        { title: 'Requested', body: 'Intent expressed by an authenticated principal.' },
        { title: 'Authorized', body: 'Permission and policy evaluated on a trusted boundary.' },
        { title: 'Submitted', body: 'Handed to the responsible downstream system.' },
        { title: 'Settled', body: 'Evidence of a completed movement.' },
        { title: 'Reconciled', body: 'Matched to the canonical record.' },
      ] },
      { kind: 'rows', eyebrow: 'Infrastructure and reporting', title: 'Privileged systems stay outside public client authority.', tonal: true, items: [
        { title: 'Infrastructure boundary', body: 'Neptlium keeps privileged credentials, provider secrets and service-role capabilities on reviewed server-side boundaries. Where deployment or infrastructure controls are not publicly verified, this page does not convert implementation assumptions into external security claims.' },
        { title: 'Report a security concern', body: 'Use Neptlium’s established contact route and avoid including passwords, private keys, authentication tokens or other sensitive credentials in an initial message.', href: '/contact', link: 'Contact Neptlium' },
      ] },
    ]}
  />;
}

export default function SecurityPage() {
  return <><SecurityPageContent /><PageContext route="/security" /></>;
}
