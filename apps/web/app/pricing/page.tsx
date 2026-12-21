import { PageContext } from '@/components/page-context';
import { createPageMetadata } from '@/lib/seo';
import { EditorialPage } from '@/components/editorial-page';
import { AccessPaths, CommercialTerms } from '@/components/commercial-access';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import styles from '../home-elite.module.css';

export const metadata = {
  ...createPageMetadata({
    title: 'Access, costs and terms | Neptlium',
    description: 'Compare account access, commercial terms and investment information.',
    path: '/pricing',
    index: false,
  }),
  robots: { index: false, follow: true },
};

export default function Page() {
  return <>
    <EditorialPage
      plane="paper"
      eyebrow="Access and pricing"
      title="Choose how you begin."
      lead="Understand account access, membership conditions and the costs that matter before making a financial commitment."
      primary={{ label: 'Compare access', href: '#access-options' }}
      secondary={{ label: 'Contact us', href: '/contact' }}
      aside={{ label: 'Commercial terms', body: 'No paid membership or purchasable investment offering is published here. Confirm applicable fees, eligibility and minimums before making a financial commitment.' }}
      blocks={[]}
    >
      <section className={styles.section} id="access-options" aria-labelledby="access-options-title">
        <div className={styles.shell}><h2 id="access-options-title">Access by audience.</h2><AccessPaths /></div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="commercial-terms-title">
        <div className={styles.shell}>
          <h2 id="commercial-terms-title">Memberships, offers and concessions</h2>
          <p className={styles.sectionLead}>No public membership price, introductory discount, cashback or promotional reward is offered on this page.</p>
          <CommercialTerms />
          <div className={styles.relatedLinks}><MarketingLink variant="textLink" href="/investments#plans">Explore investment objectives<MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/terms">Read terms<MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/risk-disclosure">Investment risks<MarketingIcon name="forward" /></MarketingLink></div>
        </div>
      </section>
    </EditorialPage>
    <PageContext route="/pricing" />
  </>;
}
