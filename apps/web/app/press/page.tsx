import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Press — Neptlium', description: 'Verified company description and media inquiry information for Neptlium. Announcements and coverage appear only when sourceable materials exist.', path: '/press', index: false });

function PressPageContent() {
  return <EditorialPage
    eyebrow="Press"
    title="Company information for media and institutional reference."
    lead="This page contains only company information that can be stated without inventing coverage, milestones or institutional validation."
    primary={{ label: 'Contact us', href: '/contact' }}
    secondary={{ label: 'About Neptlium', href: '/company' }}
    aside={{ label: 'Company description', body: 'Neptlium is a financial technology company focused on investing, personal capital and business finances, with a developing institutional direction.' }}
    blocks={[
      { kind: 'rows', eyebrow: 'Reference', title: 'What can be stated today.', items: [
        { title: 'Company description', body: 'Neptlium is building an operating environment for understanding, coordinating and governing capital while preserving distinctions between observed, provider-reported, modeled, proposed, authorized and consequential state.' },
        { title: 'Publication standard', body: 'Announcements, partnerships, product capabilities, regulatory status, awards, customer claims and other consequential company statements should be published only when they are verified and appropriate to disclose.' },
        { title: 'Media inquiries', body: `Requests for verified company information may be directed to ${SITE.supportEmail}. Neptlium does not present fabricated press quotes, logos, awards or media coverage to imply external validation.`, href: '/contact', link: 'Send an inquiry' },
      ] },
    ]}
  />;
}

export default function PressPage() {
  return <><PressPageContent /><PageContext route="/press" /></>;
}
