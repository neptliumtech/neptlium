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
      objectiveTitle="Build understanding around your own financial goals."
      objectives={[
        { title: 'Understand investments', description: 'Explore the ideas, structures and risks behind investment opportunities. Research is educational, not a recommendation to buy or sell.', href: '/investments' },
        { title: 'See the whole portfolio', description: 'Understand how holdings, liquidity and concentration relate to your financial objectives.', href: '/portfolio' },
        { title: 'Think about allocation', description: 'Explore the relationship between your goals, time horizon and capital distribution.', href: '/allocation' },
        { title: 'Put information in context', description: 'Examine the evidence and assumptions behind financial decisions.', href: '/intelligence' },
      ]}
      steps={[
        { title: 'Explore', description: 'Read the investment themes and consider the questions that matter to you.' },
        { title: 'Understand', description: 'Learn how portfolio composition, liquidity and allocation relate to a financial objective.' },
        { title: 'Get started', description: 'Create a Capital account when you are ready. Confirm eligibility and available services before committing capital.' },
      ]}
      questions={[
        { question: 'Can I read research without opening an account?', answer: 'Yes. The public investment collections and learning resources are available to explore without registering.' },
        { question: 'Does opening an account mean I can invest immediately?', answer: 'No. Account access is separate from investment eligibility, available instruments, funding and transaction permissions.' },
        { question: 'Is the research a personal recommendation?', answer: 'No. The public material is educational and does not consider your individual circumstances.' },
      ]}
      closing="Get started with Capital."
      secondary={{ label: 'Sign in', href: SITE.personalSignInUrl }}
      availability="Account access does not establish eligibility for investing, trading, funding or withdrawals. Confirm jurisdiction, product availability, fees and applicable terms before relying on any specific service. Investing involves risk, including loss of principal."
      disclosures={[{ label: 'Investment risks', href: '/risk-disclosure' }, { label: 'Terms', href: '/terms' }, { label: 'Contact Neptlium', href: '/contact' }]}
      action={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    />
    <PageContext route="/capital" />
  </>;
}
