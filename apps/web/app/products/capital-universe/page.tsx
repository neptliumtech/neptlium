import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Capital Universe — Capital Classification Context | Neptlium', description: 'Neptlium Capital Universe provides an organizational context for capital roles and operating categories without implying unsupported asset, entity, provider, market or execution availability.', path: '/products/capital-universe' });

const roles = [
  { title: 'Reserve', body: 'Capital associated with resilience, liquidity or defined obligations where that purpose is represented.' },
  { title: 'Core', body: 'Capital organized around a durable strategic role within the operating model.' },
  { title: 'Growth', body: 'Capital associated with a longer-horizon growth role where that classification is supported.' },
  { title: 'Opportunity', body: 'Capital set aside for bounded opportunity contexts rather than treated as generally deployable.' },
  { title: 'Restricted', body: 'Capital whose use remains constrained by policy, state, provider conditions or other verified limits.' },
] as const;

function CapitalUniversePageContent() {
  return <EditorialPage
    eyebrow="Capital · Capital roles"
    title="Organize capital by operating role, not only by instrument."
    lead="Capital roles provide a classification context for understanding how pools of capital relate to purpose, portfolio structure and allocation intent."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Allocation', href: '/allocation' }}
    art="capital"
    blocks={[
      { kind: 'grid', eyebrow: 'Capital roles', title: 'Purpose can remain stable even when instruments and infrastructure change.', items: roles },
      { kind: 'statement', eyebrow: 'Classification boundary', title: 'A taxonomy is not a catalogue of available assets.', tonal: true, body: ['Capital roles can help connect portfolio, treasury and allocation reasoning without implying that every instrument, account structure or strategy represented conceptually is supported operationally.', 'Classification does not establish asset, legal-entity, network, custody, market or execution availability. Classification describes operating context, not provider capability.'] },
      { kind: 'statement', eyebrow: 'Provider independence', title: 'Capital context should remain useful as providers and infrastructure change.', plane: 'capital', body: ['The operating model is designed to preserve product meaning without defining capital identity around a single provider, network, venue or asset class.'], action: { label: 'See roles in Allocation', href: '/allocation' } },
    ]}
    disclosure={DISCLOSURES.investment}
  />;
}

export default function CapitalUniversePage() {
  return <><CapitalUniversePageContent /><PageContext route="/products/capital-universe" /></>;
}
