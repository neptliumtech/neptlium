import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Allocation — Neptlium',
  description: 'Model and review how capital may be arranged without confusing intention with execution.',
  path: '/allocation',
});

function AllocationPageContent() {
  return <EditorialPage
    eyebrow="Allocation"
    title="Shape how your capital is arranged."
    lead="Model a more intentional structure, understand the implications, and keep review separate from execution."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'View Portfolio', href: '/portfolio' }}
    plane="capital"
    aside={{ label: 'Decision context', body: 'What is arranged today, where is it concentrated, and how much flexibility does the structure leave?' }}
    blocks={[
      { kind: 'rows', eyebrow: 'Current and modeled', title: 'Start from the portfolio that exists.', lead: 'The present structure is evidence to review, not a verdict about what should happen next.', items: [
        { title: 'Current structure', body: 'Allocation begins by understanding current composition, liquidity and concentration.', href: '/portfolio', link: 'See Portfolio' },
        { title: 'Modeled structure', body: 'A modeled allocation makes the intended differences easy to see before any action is considered.' },
        { title: 'Capital roles', body: 'Reserve, core, growth and opportunity roles connect intent to structure.', href: '/products/capital-universe', link: 'Explore capital roles' },
      ] },
      { kind: 'grid', eyebrow: 'Liquidity and concentration', title: 'See the trade-offs inside the arrangement.', lead: 'A different allocation can imply changes to liquidity, concentration and exposure. Neptlium surfaces those implications as decision context rather than predicted returns.', tonal: true, items: [
        { title: 'Liquidity', body: 'How flexible is the structure? Keep more liquid capital visible beside committed exposure.' },
        { title: 'Concentration', body: 'Where does the structure lean? Understand where fewer exposures carry more structural weight.' },
        { title: 'Change', body: 'What would the model alter? Review the implications before considering action.' },
      ] },
      { kind: 'steps', eyebrow: 'Decision lifecycle', title: 'Modeling is not execution.', lead: 'Each stage has a different meaning. A modeled structure expresses intention; it does not move capital or guarantee that an action will occur.', items: [
        { title: 'Model', body: 'Proposed arrangement.' },
        { title: 'Review', body: 'Decision context and implications.' },
        { title: 'Approve', body: 'A recorded decision, distinct from movement.' },
        { title: 'Execute', body: 'A governed action with its own evidence.' },
        { title: 'Reconcile', body: 'What ultimately happened, matched to authority.' },
      ] },
      { kind: 'statement', eyebrow: 'Allocation and Portfolio', title: 'Current and target views belong together, but they should never be confused.', plane: 'capital', body: ['Portfolio shows the composition. Allocation gives it intention. The distinction creates clearer financial decisions and a more trustworthy record of change.'], action: { label: 'Return to Portfolio', href: '/portfolio' } },
    ]}
    disclosure={`${DISCLOSURES.modeling} ${DISCLOSURES.general}`}
  />;
}

export default function AllocationPage() {
  return <><AllocationPageContent /><PageContext route="/allocation" /></>;
}
