import { PageContext } from '@/components/page-context';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { PlatformIndex } from '@/components/platform-index';
import { createPageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/content/site';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Products — Neptlium',
  description: 'Explore Neptlium Capital for individuals and Neptlium Treasury for businesses.',
  path: '/products',
});

function ProductsPageContent() {
  return (
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="obsidian" aria-labelledby="products-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Products</p><h1 id="products-title">One platform. Purpose-built experiences.</h1></div>
            <div>
              <p className={styles.lead}>Neptlium Capital for individuals, Neptlium Treasury for organizations and the infrastructure beneath them, with a developing institutional direction.</p>
              <div className={styles.actions}>
                <MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink>
                <MarketingLink variant="secondary" href="/contact">Contact us</MarketingLink>
              </div>
            </div>
          </div>
          <PlatformIndex headingLevel={2} />
          <p className={styles.note}>Availability labels describe how each experience is accessed today. They are not a statement that every capability, asset or rail is available to every user.</p>
        </div>
      </section>
    </div>
  );
}

export default function ProductsPage() {
  return <><ProductsPageContent /><PageContext route="/products" /></>;
}
