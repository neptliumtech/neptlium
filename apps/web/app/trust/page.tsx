import { MarketingLink } from '@/components/marketing-link';
import { PageContext } from '@/components/page-context';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Trust and responsibility',
  description: 'Understand Neptlium’s approach to security, privacy, risk and the limits of financial services.',
  path: '/trust',
});

const topics = [
  { title: 'Privacy', description: 'Understand the treatment of personal information and the choices available to you.', href: '/privacy' },
  { title: 'Security', description: 'Read about identity, access and the responsibilities surrounding sensitive financial information.', href: '/security' },
  { title: 'Financial risk', description: 'Investments and digital assets can involve loss. Understand the risks and restrictions before making financial decisions.', href: '/risk-disclosure' },
  { title: 'Availability and terms', description: 'A planned or illustrative experience is not an available service. Legal documents marked draft are not effective terms; confirm the applicable terms for your circumstances.', href: '/terms' },
] as const;

export default function TrustPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="paper" aria-labelledby="trust-title">
        <div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Trust and responsibility</p><h1 id="trust-title">Confidence starts with honest information.</h1></div><p className={styles.lead}>We believe financial information should be clear about its source, uncertainty and limitations. Responsible technology begins with communicating what is known and what remains uncertain.</p></div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="trust-topics">
        <div className={`${styles.shell} ${styles.split}`}><h2 id="trust-topics">Understand the details that matter.</h2><div className={styles.editorialRows}>{topics.map(({ title, description, href }) => <article key={href}><h3>{title}</h3><p>{description}</p><MarketingLink variant="textLink" href={href}>Read more <MarketingIcon name="forward" /></MarketingLink></article>)}</div></div>
      </section>
      <section className={styles.section} aria-labelledby="trust-boundaries">
        <div className={`${styles.shell} ${styles.split}`}><h2 id="trust-boundaries">Keep information and action distinct.</h2><div><p className={styles.lead}>Illustrations and modeled information help explain possibilities; they are not authoritative financial records. Check the evidence behind a balance, distinguish an approved action from a settled one, and ask about any missing information. Risk, suitability and service availability depend on individual circumstances and applicable terms.</p><MarketingLink variant="textLink" href="/contact">Ask a question <MarketingIcon name="forward" /></MarketingLink></div></div>
      </section>
    </div>
    <PageContext route="/trust" />
  </>;
}
