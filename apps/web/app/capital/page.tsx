import { PageContext } from '@/components/page-context';
import { FinancialJourney } from '@/components/financial-journey';
import { createPageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({
  title: 'Neptlium Capital — Personal investing and wealth',
  description: 'Explore investment information, portfolio context and personal capital objectives.',
  path: '/capital',
});

export default function CapitalPage() {
  return <>
    <FinancialJourney
      plane="capital"
      eyebrow="Neptlium Capital / For individuals"
      title="Invest with a clearer perspective."
      intro="Make sense of your investment objectives, portfolio and personal capital. Start with information that helps you understand the choices in front of you."
      art="capital"
      objectives={[
        { title: 'Understand investments', description: 'Explore the ideas, structures and risks behind investment opportunities. Research is educational, not a recommendation to buy or sell.', href: '/investments' },
        { title: 'See the whole portfolio', description: 'Understand how holdings, liquidity and concentration relate to your financial objectives.', href: '/portfolio' },
        { title: 'Think about allocation', description: 'Explore the relationship between your goals, time horizon and capital distribution.', href: '/allocation' },
        { title: 'Put information in context', description: 'Examine the evidence and assumptions behind financial decisions.', href: '/intelligence' },
      ]}
      availability="Account access does not establish eligibility for investing, trading, funding or withdrawals. Confirm jurisdiction, product availability, fees and applicable terms before relying on any specific service. Investing involves risk, including loss of principal."
      disclosures={[{ label: 'Investment risks', href: '/risk-disclosure' }, { label: 'Terms', href: '/terms' }, { label: 'Contact Neptlium', href: '/contact' }]}
      action={{ label: 'Explore Capital account access', href: SITE.personalSignUpUrl }}
    />
    <PageContext route="/capital" />
  </>;
}
