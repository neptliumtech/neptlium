import { InstitutionalReadiness } from '@/components/institutional-readiness';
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
      objectiveTitle="Explore the needs of professional capital."
      objectives={[
        { title: 'Organization structures', description: 'Planned support for understanding financial context across entities and responsibilities.' },
        { title: 'Mandates and oversight', description: 'A developing direction for examining objectives, restrictions and decision responsibilities.' },
        { title: 'Reporting and visibility', description: 'Explore future needs for reliable financial information and records.' },
      ]}
      audiences={[
        { title: 'Funds', description: 'Discuss how a future information environment might reflect the fund structure, investment mandate and responsibilities of appointed parties.', considerations: ['Entity and mandate boundaries', 'Liquidity and valuation sources', 'Approval and reporting responsibilities'] },
        { title: 'Family offices', description: 'Consider how separate family entities, ownership interests and decision rights would need to remain distinguishable in consolidated information.', considerations: ['Entity-level visibility', 'Confidentiality and access boundaries', 'Cash needs and long-term objectives'] },
        { title: 'Asset managers', description: 'Explore requirements for separating client mandates, investment restrictions, operating responsibilities and evidence of decisions.', considerations: ['Mandate-specific restrictions', 'Source and timing of reporting data', 'Oversight and exception records'] },
      ]}
      steps={[
        { title: 'Share your requirements', description: 'Tell us about your organization, financial objectives and the challenges you are considering.' },
        { title: 'Discuss the direction', description: 'Explore potential needs around visibility, reporting and responsibilities.' },
        { title: 'Stay informed', description: 'Any future service will need separately confirmed availability, eligibility and applicable terms.' },
      ]}
      questions={[
        { question: 'Is Institutional available today?', answer: 'No. Institutional is a planned direction, not a currently available institutional service.' },
        { question: 'Who can express interest?', answer: 'Funds, family offices, asset managers and other professional organizations may contact Neptlium to discuss their requirements.' },
        { question: 'Does an inquiry create an account or mandate?', answer: 'No. A conversation is not onboarding, an investment mandate, a service agreement or a commitment.' },
      ]}
      workshop={<InstitutionalReadiness />}
      closing="Discuss your institutional requirements."
      secondary={{ label: 'Trust and responsibility', href: '/trust' }}
      availability="Neptlium Institutional is planned, not a currently available institutional service. No institutional onboarding, execution, custody, brokerage or investment advisory service is represented as available. Contact Neptlium to discuss requirements."
      disclosures={[{ label: 'Risk disclosures', href: '/risk-disclosure' }, { label: 'Trust and responsibility', href: '/trust' }]}
      action={{ label: 'Discuss requirements', href: '/contact#institutional' }}
    />
    <PageContext route="/institutional" />
  </>;
}
