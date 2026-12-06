import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SovereignBackdrop } from '@/components/sovereign-backdrop';
import { SolutionStories } from '@/components/solution-stories';
import { DISCLOSURES } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';
import styles from './home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Financial technology for a clearer way forward',
  description: 'Explore Neptlium Capital for personal investing and Neptlium Treasury for business finances, with a developing institutional direction.',
  path: '/',
});

const audiences = [
  ['Individuals', 'Approach investment decisions with a clearer understanding of your objectives, portfolio and financial circumstances.'],
  ['Businesses', 'Keep the bigger financial picture in view as you assess obligations, liquidity and payment needs.'],
  ['Professional organizations', 'Discuss future solutions for complex capital requirements and institutional operating needs.'],
] as const;

export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${styles.sovereignHero}`} data-sovereign-plane="obsidian" aria-labelledby="home-title">
        <SovereignBackdrop />
        <div className={`${styles.shell} ${styles.heroGrid} ${styles.sovereignHeroGrid}`}>
          <div>
            <p className={styles.eyebrow}>NEPTLIUM / Financial technology</p>
            <h1 id="home-title" data-npt-nts="hero">A clearer way forward in finance.</h1>
            <p className={styles.lead}>Financial technology designed around investing, business finances and evolving financial needs.</p>
            <div className={styles.actions}>
              <MarketingLink variant="primary" href="/solutions">Explore solutions <MarketingIcon name="forward" /></MarketingLink>
              <MarketingLink variant="secondary" href="/company">About Neptlium</MarketingLink>
            </div>
            <p className={styles.signature}>Capital, intelligently managed.</p>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="solutions-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Our solutions</p>
          <h2 id="solutions-title">Different needs. One financial perspective.</h2>
          <SolutionStories />
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="audiences-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Who we serve</p><h2 id="audiences-title">Built around your financial objectives.</h2></div>
          <div className={styles.editorialRows}>{audiences.map(([title, description]) => <article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="approach-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Our approach</p><h2 id="approach-title">Clarity before complexity.</h2></div>
          <div><p className={styles.lead}>We believe financial technology should make information easier to understand, decisions easier to examine and responsibilities clear. Our approach is guided by precision, responsible innovation and long-term thinking.</p><MarketingLink variant="textLink" href="/company#our-approach">Discover our approach <MarketingIcon name="diagonal" /></MarketingLink></div>
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="trust-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Trust and responsibility</p><h2 id="trust-title">Confidence starts with clarity.</h2></div>
          <div className={styles.editorialRows}><p className={styles.lead}>Understand how Neptlium approaches privacy, security, financial risk and the limits of available services.</p><MarketingLink variant="textLink" href="/trust">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/privacy">Privacy <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/risk-disclosure">Risk disclosures <MarketingIcon name="forward" /></MarketingLink></div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="next-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Next steps</p><h2 id="next-title">Find the right direction for your finances.</h2></div>
          <div><p className={styles.lead}>Explore our financial solutions or speak with Neptlium about your requirements.</p><div className={styles.actions}><MarketingLink variant="primary" href="/contact">Contact us <MarketingIcon name="forward" /></MarketingLink></div></div>
        </div>
      </section>
      <div className={`${styles.shell} ${styles.disclosure}`}><p>{DISCLOSURES.investment} {DISCLOSURES.business} {DISCLOSURES.general}</p></div>
    </div>
  );
}
