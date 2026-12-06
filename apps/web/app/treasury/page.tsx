import { PageContext } from '@/components/page-context';
import { FinancialJourney } from '@/components/financial-journey';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Neptlium Treasury — Business finances',
  description: 'Explore business liquidity, payments, financial visibility and operational control.',
  path: '/treasury',
});

export default function TreasuryPage() {
  return <>
    <FinancialJourney
      plane="platinum"
      eyebrow="Neptlium Treasury / For businesses"
      title="Bring business finances into focus."
      intro="Explore a financial experience designed around the relationship between your business's liquidity, obligations, payments and responsibilities."
      art="treasury"
      objectives={[
        { title: 'Financial visibility', description: 'Consider cash, obligations and financial activity together so the broader financial picture is easier to understand.' },
        { title: 'Business payments', description: 'Explore payment requirements, counterparties and records in context.', href: '/payments' },
        { title: 'Liquidity and planning', description: 'Understand how funding needs and expected obligations relate to one another.', href: '/solutions/treasury-coordination' },
        { title: 'Operational responsibility', description: 'Consider which team members review financial decisions and what controls the organization needs.' },
      ]}
      availability="Treasury access and described workflows do not establish banking, custody, payments execution or settlement availability. Specific services, currencies, fees and eligibility must be confirmed for the organization and jurisdiction."
      disclosures={[{ label: 'Terms', href: '/terms' }, { label: 'Risk disclosures', href: '/risk-disclosure' }, { label: 'Treasury access', href: 'https://treasury.neptlium.com' }]}
      action={{ label: 'Discuss your business needs', href: '/contact' }}
    />
    <PageContext route="/treasury" />
  </>;
}
