import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Performance: reading outcomes in context | Neptlium', description: 'How to read portfolio performance with its source, period, method and cash flows in view, and why reported, calculated and estimated figures differ.', path: '/products/performance', index: false });

const questions = [
  { title: 'Source', body: 'Where does the figure come from: reported by the institution holding the assets, calculated by Neptlium or estimated?' },
  { title: 'Period', body: 'What exact interval does the result describe, and are comparison periods defined consistently?' },
  { title: 'Method', body: 'Which calculation method, assumptions and data limitations affect interpretation?' },
  { title: 'Cash flows', body: 'Which deposits, withdrawals or transfers changed capital during the period and must be separated from investment outcome?' },
  { title: 'Context', body: 'How do composition, concentration and liquidity affect the meaning of the result?' },
] as const;

function PerformancePageContent() {
  return <EditorialPage
    eyebrow="Capital · Performance"
    title="Performance requires context before interpretation."
    lead="A return figure does not explain itself. Where it comes from, the period it covers, how it was calculated and the money that moved in and out all shape what it can tell you."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Portfolio', href: '/portfolio' }}
    aside={{ label: 'On this website', body: 'This website shows no customer returns, performance guarantees or investment outcomes.' }}
    blocks={[
      { kind: 'steps', eyebrow: 'Five questions', title: 'Five questions before reading an outcome.', items: questions },
      { kind: 'statement', eyebrow: 'Know the source', title: 'Reported, calculated and estimated figures are not equally certain.', plane: 'capital', body: ['When performance information is shown, its source and method should be shown with it. An estimate should never look as certain as a figure reported by the institution that holds the assets.', 'Performance information is context, not a guarantee, forecast or investment recommendation.'] },
      { kind: 'statement', eyebrow: 'Portfolio context', title: 'Return the outcome to the portfolio that gives it meaning.', body: ['Performance belongs beside composition, exposure, concentration, liquidity and the money you added or withdrew. Neptlium is designed to keep those connections in view rather than isolate a percentage.'], action: { label: 'Explore Portfolio', href: '/portfolio' } },
    ]}
    disclosure={DISCLOSURES.investment}
  />;
}

export default function PerformancePage() {
  return <><PerformancePageContent /><PageContext route="/products/performance" /></>;
}
