import { PageContext } from '@/components/page-context';
import { FinancialJourney } from '@/components/financial-journey';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Neptlium Institutional — Planned direction',
  description: 'A developing direction for funds, family offices, asset managers and professional financial needs.',
  path: '/institutional',
});

export default function InstitutionalPage() {
  return <>
    <FinancialJourney
      plane="institutional"
      art="institutional"
      eyebrow="Neptlium Institutional / Planned"
      title="A considered direction for professional capital."
      intro="Neptlium is exploring financial solutions for funds, family offices and asset managers with more complex organizational and financial requirements."
      objectives={[
        { title: 'Organization structures', description: 'Planned support for understanding financial context across entities and responsibilities.' },
        { title: 'Mandates and oversight', description: 'A developing direction for examining objectives, restrictions and decision responsibilities.' },
        { title: 'Reporting and visibility', description: 'Explore future needs for reliable financial information and records.' },
      ]}
      availability="Neptlium Institutional is planned, not a currently available institutional service. No institutional onboarding, execution, custody, brokerage or investment advisory service is represented as available. Contact Neptlium to discuss requirements."
      disclosures={[{ label: 'Risk disclosures', href: '/risk-disclosure' }, { label: 'Trust and responsibility', href: '/trust' }]}
      action={{ label: 'Discuss requirements', href: '/contact' }}
    />
    <PageContext route="/institutional" />
  </>;
}
