import { PUBLIC_OFFERINGS } from '@/lib/content/public-architecture';
import { MarketingLink } from './marketing-link';
import { MarketingIcon } from './marketing-icon';
import styles from '@/app/home-elite.module.css';

/** Commercial inquiry topics retain their public-register classification, not live products. */
export function SolutionDirectory() {
  const topics = PUBLIC_OFFERINGS.filter((offering) => offering.classification === 'commercial inquiry');
  return <section className={styles.section} aria-labelledby="solution-directory-title">
    <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
      <div><h2 id="solution-directory-title">Explore by financial need.</h2><p className={styles.sectionLead}>These are conversation topics, not a catalogue of purchasable services. Explore the relevant information and discuss your requirements.</p><MarketingLink href="/contact" variant="secondary">Contact Neptlium<MarketingIcon name="forward" /></MarketingLink></div>
      <div className={styles.editorialRows}>{topics.map(({ label, description, href }) => <article key={label}><h3>{label}</h3><p>{description}</p><MarketingLink variant="textLink" href={href}>Explore {label.toLowerCase()}<MarketingIcon name="forward" /></MarketingLink></article>)}</div>
    </div>
  </section>;
}
