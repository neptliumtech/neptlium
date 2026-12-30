import { ProductNavigation } from '@/components/product-navigation';
import { ProductExperienceSection } from '@/components/product-experience-section';
import { PageContext } from '@/components/page-context';
import { FinancialJourney } from '@/components/financial-journey';
import { SITE } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Neptlium Treasury — Business finances',
  description: 'Explore business liquidity, payments, financial visibility and operational control.',
  path: '/treasury',
});

export default function TreasuryPage() {
  return <>
    <ProductNavigation route="/treasury" />
    <FinancialJourney
      plane="platinum"
      eyebrow="Neptlium Treasury / For businesses"
      title="Bring business finances into focus."
      intro="Explore a financial experience designed around the relationship between your business's liquidity, obligations, payments and responsibilities."
      art="treasury"
      objectiveTitle="See your business finances in context."
      objectives={[
        { title: 'Financial visibility', description: 'Consider cash, obligations and financial activity together so the broader financial picture is easier to understand.' },
        { title: 'Business payments', description: 'Explore payment requirements, counterparties and records in context.' },
        { title: 'Liquidity and planning', description: 'Understand how funding needs and expected obligations relate to one another.' },
        { title: 'Operational responsibility', description: 'Consider which team members review financial decisions and what controls the organization needs.' },
      ]}
      steps={[
        { title: 'Identify your needs', description: 'Consider the accounts, upcoming payments, funding requirements and people involved.' },
        { title: 'Discuss the right fit', description: 'Tell Neptlium about your organization and the financial workflows you want to improve.' },
        { title: 'Confirm availability', description: 'Establish the applicable services, eligibility and terms before initiating financial activity.' },
      ]}
      questions={[
        { question: 'How should a business prepare for Treasury access?', answer: 'Identify authorized representatives, operating jurisdictions, expected currencies, payment volumes and approval responsibilities. Discuss these requirements before sharing sensitive documents through any approved onboarding channel.' },
        { question: 'How are payment requests different from settled payments?', answer: 'A request, approval, provider submission and confirmed settlement are distinct states. Review the relevant records before treating funds as available or obligations as discharged.' },
        { question: 'Who is Treasury designed for?', answer: 'Businesses and organizations seeking better context around liquidity, payments and financial operations.' },
        { question: 'Can every business make payments immediately?', answer: 'No. Payment availability depends on the organization, jurisdiction, supported services and operating requirements.' },
        { question: 'I already have Treasury access. Where do I go?', answer: 'Use the Treasury access link. Your personal Capital account remains separate from your organization workspace.' },
      ]}
      closing="Start a conversation about your business finances."
      secondary={{ label: 'Treasury access', href: SITE.businessAppUrl }}
      availability="Treasury access and described workflows do not establish banking, custody, payments execution or settlement availability. Specific services, currencies, fees and eligibility must be confirmed for the organization and jurisdiction."
      disclosures={[{ label: 'Terms', href: '/terms' }, { label: 'Risk disclosures', href: '/risk-disclosure' }, { label: 'Treasury access', href: SITE.businessAppUrl }]}
      action={{ label: 'Discuss your business needs', href: '/contact#treasury' }}
    />
    <ProductExperienceSection mode="treasury" /><PageContext route="/treasury" />
  </>;
}
