import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Platform — One shared financial system',
  description: 'Understand how Neptlium Personal and Business experiences share identity, authority, evidence, ledger, reconciliation and audit principles.',
  path: '/platform',
});

function PlatformPageContent() {
  return <EditorialPage
    eyebrow="How Neptlium works"
    title="One shared financial system underneath."
    lead="Neptlium serves invested capital and operational capital through two product journeys built on one control philosophy."
    primary={{ label: 'Explore Capital', href: '/capital' }}
    secondary={{ label: 'Explore Treasury', href: '/treasury' }}
    art="institutional"
    blocks={[
      { kind: 'grid', eyebrow: 'Product family', title: 'Personal and Business above one shared core.', lead: 'The customer experience changes with the job to be done. The underlying expectations around identity, authority, evidence, reconciliation and audit do not.', items: [
        { title: 'Neptlium Capital', body: 'Personal: capital, portfolio, allocation, investments, activity and documents.', href: '/capital', link: 'Explore Capital' },
        { title: 'Neptlium Treasury', body: 'Business: treasury, payments, approvals, policies, risk and audit.', href: '/treasury', link: 'Explore Treasury' },
        { title: 'Shared Neptlium core', body: 'One identity, authority and evidence model beneath both journeys.', href: '/security', link: 'Read about security' },
      ] },
      { kind: 'steps', eyebrow: 'Operating principles', title: 'The same words should mean the same thing everywhere.', lead: 'Modeled does not mean executed. Submitted does not mean settled. Settled does not mean reconciled. Provider evidence does not become canonical financial truth merely because it is visible.', tonal: true, items: [
        { title: 'Identity', body: 'Know who is acting.' },
        { title: 'Authority', body: 'Know what they are allowed to do.' },
        { title: 'Evidence', body: 'Preserve what happened and why.' },
        { title: 'Reconciliation', body: 'Resolve financial consequence explicitly.' },
      ] },
      { kind: 'statement', eyebrow: 'Choose a journey', title: 'The platform stays coherent as the customer changes.', plane: 'institutional', body: ['Personal prioritizes capital clarity and investment context. Business prioritizes treasury control and operational authority. Both remain unmistakably Neptlium, with audit and evidence preserved throughout.'], action: { label: 'Explore solutions', href: '/solutions' } },
    ]}
    disclosure={DISCLOSURES.availability}
  />;
}

export default function PlatformPage() {
  return <><PlatformPageContent /><PageContext route="/platform" /></>;
}
