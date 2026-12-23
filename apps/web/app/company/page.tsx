import { MarketingLink } from '@/components/marketing-link';
import { PageContext } from '@/components/page-context';
import { SolutionArt, ArtworkNote } from '@/components/solution-art';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'About Neptlium',
  description: 'Discover Neptlium’s purpose, financial technology focus and approach to responsible innovation.',
  path: '/company',
});

const principles = [
  ['Clarity', 'Make financial information understandable and the choices it informs easier to examine.'],
  ['Responsibility', 'Distinguish information, intentions and financial action. Communicate limitations honestly.'],
  ['Precision', 'Design around people, their financial objectives and the context they need to make decisions.'],
  ['Long-term thinking', 'Develop coherent financial experiences that can evolve with the needs of people and organizations.'],
] as const;

const companyLinks = [
  ['Leadership and partnerships', 'The responsibilities, principles and collaboration priorities behind our direction.', '/company/leadership'],
  ['Trust and responsibility', 'Our approach to privacy, security, financial risk and the limits of available services.', '/trust'],
  ['Press and media', 'Company information and a direct route for media inquiries.', '/press'],
  ['Access, costs and terms', 'Understand account paths, eligibility and the applicable commercial conditions.', '/pricing'],
  ['Brand assets', 'The Neptlium identity, including official logos, wordmarks and digital assets.', '/company/brand'],
  ['Infrastructure and developers', 'Explore payment experiences, technical documentation and the platform boundary.', '/infrastructure'],
  ['Customer support', 'Find the appropriate contact and account-access route.', '/contact#support'],
] as const;

export default function CompanyPage() {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero} ${styles.artSurface} ${styles.artHero}`} data-sovereign-plane="paper" aria-labelledby="company-title">
      <SolutionArt kind="company" />
      <div className={styles.shell}>
        <div className={styles.artHeroCopy}><p className={styles.eyebrow}>Neptlium / Our company</p><h1 id="company-title">Financial technology with a clearer purpose.</h1><p className={styles.lead}>Neptlium brings personal capital and business financial operations together through one disciplined financial technology philosophy: better context for the decisions that matter.</p><div className={styles.actions}><MarketingLink href="/solutions" variant="primary">Explore our solutions <MarketingIcon name="forward" /></MarketingLink><MarketingLink href="#our-approach" variant="secondary">Our approach</MarketingLink></div><ArtworkNote /></div>
      </div>
    </section>
    <section className={styles.section} data-sovereign-plane="obsidian" aria-labelledby="purpose-title">
      <div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Why we exist</p><h2 id="purpose-title">Greater clarity around capital.</h2></div><div><p className={styles.lead}>Finance connects personal ambition, productive businesses and long-term opportunity. Our focus is on experiences that make financial information clearer, help people understand the decisions in front of them and keep responsibilities visible.</p><p>Neptlium brings that perspective to personal capital and business finances, with a developing institutional direction.</p></div></div>
    </section>
    <section className={styles.section} aria-labelledby="focus-title"><div className={styles.shell}><p className={styles.eyebrow}>Our business focus</p><h2 id="focus-title">Different financial needs. One disciplined approach.</h2><div className={styles.editorialRows}>
      <article><h3>Neptlium Capital</h3><p>Investing, portfolio understanding and wealth-related objectives for individuals.</p><MarketingLink variant="textLink" href="/capital">Explore Capital <MarketingIcon name="forward" /></MarketingLink></article>
      <article><h3>Neptlium Treasury</h3><p>Business finances, payment coordination and visibility into financial operations.</p><MarketingLink variant="textLink" href="/treasury">Explore Treasury <MarketingIcon name="forward" /></MarketingLink></article>
      <article><h3>Neptlium Institutional</h3><p>A developing direction for the financial needs of professional organizations. Planned, not an available institutional service.</p><MarketingLink variant="textLink" href="/institutional">Explore Institutional <MarketingIcon name="forward" /></MarketingLink></article>
    </div></div></section>
    <section id="our-approach" className={styles.section} data-sovereign-plane="platinum" aria-labelledby="approach-title">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Our principles</p><h2 id="approach-title">Progress with purpose.</h2></div>
        <div className={styles.editorialRows}>{principles.map(([title, description]) => <article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="company-information"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Company information</p><h2 id="company-information">Get to know Neptlium.</h2><p className={styles.sectionLead}>Learn about our company, how we approach responsibility, and the official resources available to you.</p></div><div className={styles.editorialRows}>{companyLinks.map(([label, description, href]) => <article key={href}><h3>{label}</h3><p>{description}</p><MarketingLink variant="textLink" href={href}>{label} <MarketingIcon name="forward" /></MarketingLink></article>)}</div></div></section>
    <PageContext route="/company" />
    <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="company-contact"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Connect with Neptlium</p><h2 id="company-contact">Start a conversation.</h2></div><div><p className={styles.lead}>For business, corporate, media or strategic collaboration inquiries, choose the appropriate contact channel.</p><MarketingLink variant="primary" href="/contact">Contact us <MarketingIcon name="forward" /></MarketingLink></div></div></section>
  </div>;
}
