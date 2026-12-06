import { PageContext } from '@/components/page-context';
import { EditorialPage } from '@/components/editorial-page';
import { createPageMetadata } from '@/lib/seo';
import { DISCLOSURES, SITE } from '@/lib/content/site';

export const metadata = createPageMetadata({ title: 'Performance — Outcome Interpretation | Neptlium', description: 'Neptlium Performance frames portfolio outcomes with source, period, methodology and cash-flow context while distinguishing calculated, provider-reported and modeled information.', path: '/products/performance' });

const questions = [
  { title: 'Source', body: 'Which evidence defines the portfolio scope and whether the result is provider-reported, calculated or otherwise derived?' },
  { title: 'Period', body: 'What exact interval does the result describe, and are comparison periods defined consistently?' },
  { title: 'Method', body: 'Which calculation method, assumptions and data limitations affect interpretation?' },
  { title: 'Cash flows', body: 'Which deposits, withdrawals or transfers changed capital during the period and must be separated from investment outcome?' },
  { title: 'Context', body: 'How do composition, concentration and liquidity affect the meaning of the result?' },
] as const;

function PerformancePageContent() {
  return <EditorialPage
    eyebrow="Capital · Performance"
    title="Performance requires context before interpretation."
    lead="A return figure is not self-explanatory. Source evidence, period, methodology, cash flows and portfolio structure determine what an outcome can responsibly say."
    primary={{ label: 'Get started', href: SITE.personalSignUpUrl }}
    secondary={{ label: 'Explore Portfolio', href: '/portfolio' }}
    aside={{ label: 'Public site', body: 'The public site presents no customer returns, performance guarantees or investment outcomes.' }}
    blocks={[
      { kind: 'steps', eyebrow: 'Interpretation framework', title: 'Five questions before reading an outcome.', items: questions },
      { kind: 'statement', eyebrow: 'State boundary', title: 'Calculated, provider-reported and modeled results do not carry the same authority.', plane: 'capital', body: ['Where performance information becomes supported, its provenance and methodology should travel with it. A derived estimate should not inherit the authority of provider evidence merely because both can be displayed in the same format.', 'Performance interpretation is informational context, not a guarantee, forecast or investment recommendation.'] },
      { kind: 'statement', eyebrow: 'Portfolio context', title: 'Return the outcome to the portfolio that gives it meaning.', body: ['Performance belongs beside composition, exposure, concentration, liquidity and capital activity. The operating model is designed to connect those relationships rather than isolate a percentage from the state that produced it.'], action: { label: 'Explore Portfolio', href: '/portfolio' } },
    ]}
    disclosure={DISCLOSURES.investment}
  />;
}

export default function PerformancePage() {
  return <><PerformancePageContent /><PageContext route="/products/performance" /></>;
}
