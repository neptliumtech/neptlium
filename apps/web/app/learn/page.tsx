import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Learn — Capital Operating Concepts | Neptlium', description: 'Learn the operating vocabulary behind capital context, treasury, allocation intent, portfolio state, provider evidence, modeling, review, authorization and financial consequence.', path: '/learn' });

const foundations = [
  { title: 'Capital context', body: 'The relationships that explain where capital stands, what role it serves, what constraints apply and which evidence supports the current view.' },
  { title: 'Portfolio state', body: 'A representation of composition and related portfolio context at a point or period, with source and authority retained where known.' },
  { title: 'Treasury context', body: 'Liquidity, reserves, funding requirements and readiness considered alongside the portfolio activity and obligations they support.' },
  { title: 'Allocation intent', body: 'A proposed way to organize or position capital. Intent can be modeled and reviewed without becoming an instruction, authorization or outcome.' },
  { title: 'Provider evidence', body: 'Information reported by an external provider or consequential system. Its provenance matters and should not be silently rewritten as another kind of state.' },
] as const;

const lifecycle = [
  { title: 'Modeled state', body: 'A calculated, hypothetical or proposed representation used to reason about what may change. It is not evidence that capital has moved.' },
  { title: 'Authoritative state', body: 'State supported by the system or evidence designated to establish that fact for the relevant operating purpose. Authority is contextual, not decorative.' },
  { title: 'Review', body: 'The deliberate examination of evidence, assumptions, constraints and proposed work before an authorization boundary is crossed.' },
  { title: 'Authorization', body: 'The identity, permission and policy boundary that permits a sensitive operation to proceed. Authorization does not itself prove execution or settlement.' },
  { title: 'Financial consequence', body: 'A state in which an action has produced or is producing a real financial effect. Requested, approved, submitted, settled and reconciled remain different lifecycle states.' },
] as const;

function LearnPageContent() {
  return <EditorialPage
    eyebrow="Learn"
    title="A precise vocabulary makes capital easier to govern."
    lead="Capital systems become ambiguous when the same words are used for observation, intention and outcome. These definitions explain what is known, what is proposed, what has been reviewed and what has actually become consequential."
    primary={{ label: 'Explore solutions', href: '/solutions' }}
    secondary={{ label: 'Investment research', href: '/investments' }}
    art="company"
    blocks={[
      { kind: 'rows', eyebrow: 'Foundations', title: 'Five concepts for reading a financial position.', items: foundations },
      { kind: 'steps', eyebrow: 'From intention to consequence', title: 'Five states that should never inherit each other’s authority.', tonal: true, items: lifecycle },
      { kind: 'statement', eyebrow: 'Working principle', title: 'Observed is not modeled. Proposed is not approved. Authorized is not settled.', plane: 'institutional', body: ['The operating model is designed to preserve these distinctions because financial information becomes less trustworthy when lifecycle states inherit authority from one another without evidence.', 'These definitions describe the product model. They do not imply that every capability, provider or financial action is available in every environment.'] },
      { kind: 'grid', eyebrow: 'Keep reading', title: 'Continue from vocabulary to practice.', items: [
        { title: 'How Neptlium works', body: 'Identity, authority, evidence and reconciliation across every journey.', href: '/platform', link: 'Read the overview' },
        { title: 'Security', body: 'Why signing in does not equal financial authority.', href: '/security', link: 'Read about security' },
        { title: 'Trust and responsibility', body: 'Privacy, limitations and financial risk, stated plainly.', href: '/trust', link: 'Read our commitments' },
      ] },
    ]}
    disclosure={DISCLOSURES.general}
  />;
}

export default function LearnPage() {
  return <><LearnPageContent /><PageContext route="/learn" /></>;
}
