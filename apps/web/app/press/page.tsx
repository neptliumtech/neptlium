import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Press — Neptlium', description: 'Neptlium company information, official brand assets and media inquiries.', path: '/press', index: false });

export default function PressPage() {
  return <><EditorialPage
    eyebrow="Company / Press and media"
    title="Neptlium for the media."
    lead="Company information, the Neptlium identity and a direct contact for editorial and corporate inquiries."
    primary={{ label: 'Media inquiries', href: '/contact#media' }}
    secondary={{ label: 'Brand assets', href: '/company/brand' }}
    plane="paper"
    aside={{ label: 'Media contact', body: SITE.supportEmail }}
    blocks={[
      { kind: 'statement', eyebrow: 'Company description', title: 'A clearer direction in financial technology.', body: ['Neptlium is a financial technology company focused on personal capital and business finances, with a developing institutional direction. Its purpose is to make financial information easier to understand and the decisions it informs easier to examine.'], action: { label: 'About Neptlium', href: '/company' } },
      { kind: 'rows', eyebrow: 'Media resources', title: 'Official company materials.', tonal: true, items: [
        { title: 'Brand identity', body: 'Download the NXN emblem, custom wordmark, logo lockups, app icons and colour guidance.', href: '/company/brand', link: 'Explore brand assets' },
        { title: 'Leadership and partnerships', body: 'Read about the leadership responsibilities, corporate governance and areas of strategic collaboration.', href: '/company/leadership', link: 'Leadership and partnerships' },
        { title: 'Media inquiries', body: `For company information and media requests, contact ${SITE.supportEmail}. Include the publication, subject and deadline. Obtain direct confirmation of funding, licensing, partnerships or other consequential claims before publishing.`, href: '/contact#media', link: 'Contact Neptlium' },
      ] },
    ]}
  /><PageContext route="/press" /></>;
}
