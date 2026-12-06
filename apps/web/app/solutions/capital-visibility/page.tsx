import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Capital Visibility — Neptlium', description: 'See the whole capital picture across accounts, companies, positions and liquidity.', path: '/solutions/capital-visibility' });

function PageContent() {
  return <EditorialPage
    eyebrow="Financial visibility"
    title="See the whole capital picture."
    lead="Understand the relationships between business accounts, current positions and upcoming obligations, without mistaking estimates for confirmed information."
    primary={{ label: 'Contact us', href: '/contact#treasury' }}
    secondary={{ label: 'Explore Treasury', href: '/treasury' }}
    art="treasury-visibility"
    blocks={[
      { kind: 'steps', eyebrow: 'How it comes together', title: 'See the larger financial picture.', items: [
        { title: 'Consider accounts together.', body: 'Business finances can span several accounts and entities. Consider each in context while retaining its individual details.' },
        { title: 'Know what is confirmed.', body: 'Keep reported balances, estimates and future projections distinct. Know what still needs to be confirmed.' },
        { title: 'Move from visibility to understanding.', body: 'Portfolio context and intelligence work together so the system can explain not only what is visible, but what it means.', href: '/intelligence', link: 'Explore Intelligence' },
      ] },
      { kind: 'statement', eyebrow: 'Evidence', title: 'Clarity includes what you do not yet know.', plane: 'platinum', body: ['A financial picture should show which information is confirmed, which is estimated and which is missing. Visibility alone does not establish that funds are available to use.'], action: { label: 'How Neptlium works', href: '/platform' } },
    ]}
    disclosure={DISCLOSURES.business}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/solutions/capital-visibility" /></>;
}
