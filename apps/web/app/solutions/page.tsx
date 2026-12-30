import { ProductComparison } from '@/components/product-comparison';
import { AcquisitionGuide } from '@/components/acquisition-guide';
import { MarketingLink } from '@/components/marketing-link';
import { PageContext } from '@/components/page-context';
import { SolutionStories } from '@/components/solution-stories';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({ title: 'Financial solutions', description: 'Explore personal investing, business finances and our planned institutional direction.', path: '/solutions' });

export default function SolutionsPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="paper" aria-labelledby="solutions-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Solutions</p>
          <h1 id="solutions-title">Financial solutions for real objectives.</h1>
          <p className={styles.lead}>Find the Neptlium experience that fits your needs. Specific financial services depend on eligibility, jurisdiction and availability.</p>
          <SolutionStories headingLevel={2} />
        </div>
      </section>
      <section className={styles.section} data-sovereign-plane="paper" aria-labelledby="acquisition-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Find your starting point</p>
          <h2 id="acquisition-title">Choose the experience that fits your needs.</h2>
          <AcquisitionGuide />
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`}>
        <div className={`${styles.shell} ${styles.split}`}>
          <h2>Let's understand what you need.</h2>
          <div><p className={styles.lead}>Discuss investment information, business finances or future institutional requirements with Neptlium.</p><MarketingLink variant="primary" href="/contact">Contact us <MarketingIcon name="forward" /></MarketingLink></div>
        </div>
      </section>
    </div>
    <ProductComparison />
    <PageContext route="/solutions" />
  </>;
}
