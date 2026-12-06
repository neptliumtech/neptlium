import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Capital Visibility — Neptlium', description: 'See the whole capital picture across accounts, companies, positions and liquidity.', path: '/solutions/capital-visibility' });

function PageContent() {
  return <EditorialPage
    eyebrow="Financial visibility"
    title="See the whole capital picture."
    lead="Connect accounts, companies, positions, liquidity and movement so visible information keeps its source and operating meaning."
    primary={{ label: 'Contact us', href: '/contact' }}
    secondary={{ label: 'Explore Treasury', href: '/treasury' }}
    art="treasury"
    blocks={[
      { kind: 'steps', eyebrow: 'How it comes together', title: 'From fragments to one operating view.', items: [
        { title: 'Bring fragmented state together.', body: 'Capital rarely lives in one place. Neptlium gives accounts, companies and portfolio state a shared operating context without erasing their differences.' },
        { title: 'Keep the source visible.', body: 'Observed, derived and modeled information remain distinguishable so the picture stays useful without pretending to be more authoritative than the evidence.' },
        { title: 'Move from visibility to understanding.', body: 'Portfolio context and intelligence work together so the system can explain not only what is visible, but what it means.', href: '/intelligence', link: 'Explore Intelligence' },
      ] },
      { kind: 'statement', eyebrow: 'Evidence', title: 'Visible is not the same as authoritative.', plane: 'platinum', body: ['Provider observations remain evidence until the responsible process validates them. The view keeps that distinction rather than flattening every number into one status.'], action: { label: 'How Neptlium works', href: '/platform' } },
    ]}
    disclosure={DISCLOSURES.business}
  />;
}

export default function Page() {
  return <><PageContent /><PageContext route="/solutions/capital-visibility" /></>;
}
