import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { HomeBackground } from '@/components/home-background';
import { COMMERCIAL_SOLUTIONS, PRODUCTS } from '@/lib/content/public-architecture';
import { DISCLOSURES } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';
import styles from './home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Financial technology for capital and commerce',
  description: 'Explore Neptlium financial technology solutions for individuals, businesses and institutions.',
  path: '/',
});

const narratives = [
  { id: 'commerce', eyebrow: '02 / Payments & treasury', title: 'Connect commerce with financial context.', copy: 'Explore payment coordination, liquidity visibility and organizational controls. Discuss the requirements of your business before selecting a solution.', links: [['Global payments', '/payments'], ['Business treasury', '/treasury']] },
  { id: 'operations', eyebrow: '03 / Financial operations & intelligence', title: 'Make financial complexity more legible.', copy: 'Connect obligations, portfolio context and decision-making. Keep records, approvals and financial consequences distinct.', links: [['Financial operations', '/solutions/treasury-coordination'], ['Intelligence', '/intelligence']] },
  { id: 'capital', eyebrow: '04 / Investment & institutional solutions', title: 'A clearer perspective on capital.', copy: 'Explore investment research, portfolio composition and institutional requirements. Research is educational, and institutional capabilities are subject to availability and eligibility.', links: [['Neptlium Capital', '/capital'], ['Investment research', '/investments'], ['Institutional', '/institutional']] },
] as const;

export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${styles.motionHero}`} aria-labelledby="home-title">
        <HomeBackground />
        <div className={`${styles.shell} ${styles.heroGrid} ${styles.motionHeroGrid}`}>
          <div>
            <p className={styles.eyebrow}>Financial technology & capital solutions</p>
            <h1 id="home-title" data-npt-nts="hero">Connecting capital, commerce and opportunity.</h1>
            <p className={styles.lead}>Explore financial technology designed around the needs of individuals, businesses and institutions.</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/contact">Contact sales <ArrowRight aria-hidden="true" /></Link>
              <Link className={styles.secondary} href="/solutions">Explore solutions <ArrowRight aria-hidden="true" /></Link>
            </div>
            <p className={styles.signature}>Capital, intelligently managed.</p>
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="solutions-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>01 / Solutions</p>
          <h2 id="solutions-title">Start with the financial needs that matter.</h2>
          <p className={styles.sectionLead}>Seven areas for commercial discussion. Specific services depend on eligibility, supported infrastructure and product availability.</p>
          <div className={styles.audienceRows}>
            {COMMERCIAL_SOLUTIONS.map((solution) => (
              <Link href={solution.href} key={solution.label}><div><h3>{solution.label}</h3><p>{solution.description}</p></div><ArrowUpRight aria-hidden="true" /></Link>
            ))}
          </div>
        </div>
      </section>
      {narratives.map((section, index) => (
        <section key={section.id} className={`${styles.section} ${index % 2 === 0 ? styles.tonal : ''}`} aria-labelledby={section.id}>
          <div className={`${styles.shell} ${styles.split}`}>
            <div><p className={styles.eyebrow}>{section.eyebrow}</p><h2 id={section.id}>{section.title}</h2></div>
            <div className={styles.editorialRows}><p className={styles.lead}>{section.copy}</p>{section.links.map(([label, href]) => <Link key={href} className={styles.textLink} href={href}>{label} <ArrowRight aria-hidden="true" /></Link>)}</div>
          </div>
        </section>
      ))}
      <section className={styles.section} aria-labelledby="products-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>05 / Connected products</p><h2 id="products-title">One identity. Distinct financial experiences.</h2>
          <div className={styles.audienceRows}>{PRODUCTS.map((product) => <Link href={product.href} key={product.href}><div><h3>{product.label}</h3><p>{product.description}</p></div><ArrowUpRight aria-hidden="true" /></Link>)}</div>
          <div className={styles.actions}>
            <Link className={styles.secondary} href="https://app.neptlium.com/auth/sign-up">Create a Capital account <ArrowRight aria-hidden="true" /></Link>
            <Link className={styles.textLink} href="https://app.neptlium.com/auth/sign-in">Sign in to Capital <ArrowRight aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="trust-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>06 / Technology & trust</p><h2 id="trust-title">Clarity, evidence and control.</h2></div>
          <div className={styles.editorialRows}><p>Explore the principles behind financial authority, security and infrastructure. A described workflow does not establish live execution or settlement availability.</p><Link className={styles.textLink} href="/security">Security <ArrowRight aria-hidden="true" /></Link><Link className={styles.textLink} href="/infrastructure">Infrastructure <ArrowRight aria-hidden="true" /></Link><Link className={styles.textLink} href="/trust">Trust <ArrowRight aria-hidden="true" /></Link></div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="insights-title">
        <div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>07 / Perspectives</p><h2 id="insights-title">Understand the ideas shaping finance.</h2></div><div><p className={styles.lead}>Explore perspectives on capital, markets, treasury and technology.</p><Link className={styles.textLink} href="/insights">Explore insights <ArrowRight aria-hidden="true" /></Link></div></div>
      </section>
      <div className={`${styles.shell} ${styles.disclosure}`}><p>{DISCLOSURES.investment} {DISCLOSURES.business} {DISCLOSURES.general}</p></div>
    </div>
  );
}
