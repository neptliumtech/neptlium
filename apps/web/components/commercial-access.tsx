import { MarketingLink } from './marketing-link';
import { MarketingIcon } from './marketing-icon';
import { ACCESS_PATHS, COMMERCIAL_TERMS } from '@/lib/content/commercial-access';
import styles from '@/app/home-elite.module.css';

/** Informational comparison, with no checkout, promotional rate or entitlement. */
export function AccessPaths() {
  return <div className={styles.accessPaths}>
    {ACCESS_PATHS.map(({ title, audience, detail, action, secondary }) => (
      <article key={audience}>
        <p className={styles.eyebrow}>{audience}</p>
        <h3>{title}</h3>
        <p>{detail}</p>
        <MarketingLink variant="textLink" href={action.href}>{action.label}<MarketingIcon name="forward" /></MarketingLink>
        <MarketingLink variant="textLink" href={secondary.href}>{secondary.label}<MarketingIcon name="forward" /></MarketingLink>
      </article>
    ))}
  </div>;
}

export function CommercialTerms() {
  return <div className={styles.commercialTerms}>
    {COMMERCIAL_TERMS.map(({ id, title, summary, detail, status }) => (
      <article key={id} id={id}>
        <p className={styles.commercialStatus}>{status}</p>
        <h3>{title}</h3>
        <p>{summary}</p>
        <p>{detail}</p>
      </article>
    ))}
  </div>;
}

export function CommercialAccessSummary() {
  return <section className={styles.section} aria-labelledby="commercial-access-title">
    <div className={styles.shell}>
      <div className={styles.split}>
        <div><h2 id="commercial-access-title">Know what fits before you begin.</h2><p className={styles.sectionLead}>Compare account access, commercial conditions and the information you need before making a financial commitment.</p></div>
        <div className={styles.editorialRows}><article><h3>Account access</h3><p>Find your personal or organizational access path.</p><MarketingLink variant="textLink" href="/pricing#access-options">Compare access and terms<MarketingIcon name="forward" /></MarketingLink></article><article><h3>Membership and investment terms</h3><p>Understand costs, benefits, offers and eligibility before you proceed.</p><MarketingLink variant="textLink" href="/pricing#commercial-terms-title">Explore costs and terms<MarketingIcon name="forward" /></MarketingLink></article></div>
      </div>
    </div>
  </section>;
}
