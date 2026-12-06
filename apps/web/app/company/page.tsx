import { MarketingLink } from '@/components/marketing-link';
import { SolutionArt } from '@/components/solution-art';
import { PageContext } from '@/components/page-context';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'About Neptlium',
  description: 'Discover Neptlium’s purpose, financial technology focus and approach to responsible innovation.',
  path: '/company',
});

const principles = [
  ['Clarity', 'Make the financial questions that matter easier to understand.'],
  ['Responsibility', 'Communicate limitations honestly and distinguish information from financial action.'],
  ['Precision', 'Design thoughtfully around people, the decisions they make and the context they need.'],
  ['Long-term thinking', 'Develop coherent financial experiences rather than disconnected features.'],
] as const;

export default function CompanyPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="paper" aria-labelledby="company-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>About Neptlium</p><h1 id="company-title">Financial technology with a clearer purpose.</h1></div>
          <div><p className={styles.lead}>Neptlium is a financial technology company focused on personal capital and business finances, with a developing institutional direction. We believe meaningful financial objectives should guide the technology built to support them.</p><MarketingLink href="/solutions" variant="textLink">Explore our solutions <MarketingIcon name="forward" /></MarketingLink></div>
        </div>
        <div className={styles.shell}><SolutionArt kind="company" wide /></div>
      </section>
      <section id="our-approach" className={`${styles.section} ${styles.tonal}`} aria-labelledby="approach-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Our approach</p><h2 id="approach-title">Progress with purpose.</h2></div>
          <div className={styles.editorialRows}>{principles.map(([title, description]) => <article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="company-trust">
        <div className={`${styles.shell} ${styles.split}`}><h2 id="company-trust">Trust begins with what we can substantiate.</h2><div><p className={styles.lead}>Find out how we approach privacy, risk, security and the boundaries of our financial technology.</p><MarketingLink variant="textLink" href="/trust">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/contact">Contact Neptlium <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/company/leadership">Leadership and partnerships <MarketingIcon name="forward" /></MarketingLink></div></div>
      </section>
    </div>
    <PageContext route="/company" />
  </>;
}
