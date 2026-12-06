import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'How Neptlium works',
  description: 'How Neptlium Capital and Neptlium Treasury share one identity, clear permissions and financial records you can review.',
  path: '/platform',
});

function PlatformPageContent() {
  return <EditorialPage
    eyebrow="How Neptlium works"
    title="One shared financial system underneath."
    lead="Neptlium Capital for personal investing and Neptlium Treasury for business finances are built on the same foundations: clear identity, clear permissions and records you can review."
    primary={{ label: 'Explore Capital', href: '/capital' }}
    secondary={{ label: 'Explore Treasury', href: '/treasury' }}
    art="institutional"
    blocks={[
      { kind: 'grid', eyebrow: 'Product family', title: 'Two experiences, one foundation.', lead: 'Each experience is designed around the work you need to do. The way Neptlium handles identity, permissions and financial records stays the same.', items: [
        { title: 'Neptlium Capital', body: 'For individuals: investment research, portfolio, allocation, activity and documents.', href: '/capital', link: 'Explore Capital' },
        { title: 'Neptlium Treasury', body: 'For businesses: liquidity, payments, approvals, policies and records.', href: '/treasury', link: 'Explore Treasury' },
        { title: 'One foundation', body: 'The same approach to identity, permissions and records beneath both experiences.', href: '/security', link: 'Read about security' },
      ] },
      { kind: 'steps', eyebrow: 'Principles', title: 'The same words mean the same thing everywhere.', lead: 'A plan is not an investment. A submitted payment is not a settled one, and a settled payment is confirmed only when it matches the record. Neptlium keeps those stages distinct wherever they appear.', tonal: true, items: [
        { title: 'Identity', body: 'Know who is acting.' },
        { title: 'Permission', body: 'Know who has authority to do what.' },
        { title: 'Record', body: 'Keep evidence of what happened and why, with a clear audit trail.' },
        { title: 'Confirmation', body: 'Confirm financial outcomes through reconciliation with the record.' },
      ] },
      { kind: 'statement', eyebrow: 'Choose your experience', title: 'One Neptlium, shaped around you.', plane: 'institutional', body: ['Capital puts clarity about your investments first. Treasury puts control of business finances first. Both are unmistakably Neptlium, with records preserved throughout.'], action: { label: 'Explore solutions', href: '/solutions' } },
    ]}
    disclosure={DISCLOSURES.availability}
  />;
}

export default function PlatformPage() {
  return <><PlatformPageContent /><PageContext route="/platform" /></>;
}
