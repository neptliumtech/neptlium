import { PageContext } from '@/components/page-context';
import Link from 'next/link';
import { SolutionArt, ArtworkNote } from '@/components/solution-art';
import styles from '../home-elite.module.css';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Neptlium Intelligence',
  description: 'Decision-support intelligence for capital, portfolios, transactions and operating evidence without replacing financial authority.',
  path: '/intelligence',
});

const capabilities = [
  ['Observation', 'Understand what information is available, where it comes from and what it does not establish.'],
  ['Analysis', 'Consider how changing conditions, risks and assumptions affect the bigger picture.'],
  ['Perspective', 'Consider the information and its limitations. Research and decision support are not personal investment advice.'],
] as const;

function IntelligencePageContent() {
  return <div className="family-page" data-route-canvas="intelligence">
    <div className="family-shell">
      <section className="family-hero" aria-labelledby="intelligence-title">
        <div><p className="family-label">Neptlium Intelligence</p><h1 className="np-hero" id="intelligence-title">More context for the decisions that matter.</h1></div>
        <div className="family-hero-copy"><p>Explore what investment information means, what is still uncertain and the questions worth asking before making a decision.</p><div className="family-actions"><Link className="family-action family-action-primary" href="/capital">Explore Capital</Link><Link className="family-action" href="/security">Trust and security</Link></div></div>
      </section>
      <section className="family-grid" aria-label="Intelligence principles">{capabilities.map(([label,copy]) => <article className="family-card" key={label}><span>Research and context</span><h2>{label}</h2><p>{copy}</p></article>)}</section>
      <p className="family-note">Information and analysis do not create transactions or guarantee any financial outcome. Investment decisions remain subject to applicable requirements.</p>
    </div>
  </div>;
}

export default function IntelligencePage() {
  return <><IntelligencePageContent />
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.artSurface} ${styles.artHero}`} data-sovereign-plane="platinum" aria-labelledby="intelligence-research-title">
        <SolutionArt kind="capital-intelligence" />
        <div className={styles.shell}>
          <div className={styles.artHeroCopy}><p className={styles.eyebrow}>Research and perspective</p><h2 id="intelligence-research-title">Make the context behind a decision visible.</h2><p className={styles.lead}>Explore the evidence, questions and uncertainty behind the financial ideas you are considering.</p><Link className={styles.textLink} href="/investments">Explore investment research →</Link><ArtworkNote /></div>
        </div>
      </section>
    </div>
    <PageContext route="/intelligence" /></>;
}
