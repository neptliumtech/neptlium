import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Capital Universe: organize capital by purpose | Neptlium', description: 'Organize capital by the purpose it serves (reserve, core, growth, opportunity or restricted) without implying that any specific asset, account or market is available.', path: '/products/capital-universe', index: false });

const roles = [
  { title: 'Reserve', body: 'Capital set aside for resilience, liquidity or known obligations.' },
  { title: 'Core', body: 'Capital with a durable, long-term role in your plan.' },
  { title: 'Growth', body: 'Capital intended for longer-horizon growth.' },
  { title: 'Opportunity', body: 'Capital reserved for specific, limited opportunities rather than general use.' },
  { title: 'Restricted', body: 'Capital whose use is limited by policy, agreements or other confirmed conditions.' },
] as const;

function CapitalUniversePageContent() {
  return <EditorialPage
    eyebrow="Capital · Capital Universe"
    title="Organize capital by the purpose it serves."
    lead="Capital roles describe what each part of your capital is for, so portfolio and allocation decisions start from purpose rather than product."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Allocation', href: '/allocation' }}
    art="capital"
    blocks={[
      { kind: 'grid', eyebrow: 'Capital roles', title: 'Purpose can stay steady while investments change.', items: roles },
      { kind: 'statement', eyebrow: 'What a role means', title: 'A role describes a purpose, not an available product.', tonal: true, body: ['Capital roles help connect portfolio and allocation thinking. They do not mean that every investment, account type or strategy you can describe is available through Neptlium.', 'The availability of specific assets, accounts, markets and services is always confirmed separately.'] },
      { kind: 'statement', eyebrow: 'Lasting context', title: 'Your plan should outlast any single product or provider.', plane: 'capital', body: ['Neptlium is designed so the purpose of your capital is not defined by one institution, network, market or asset class.'], action: { label: 'See roles in Allocation', href: '/allocation' } },
    ]}
    disclosure={DISCLOSURES.investment}
  />;
}

export default function CapitalUniversePage() {
  return <><CapitalUniversePageContent /><PageContext route="/products/capital-universe" /></>;
}
