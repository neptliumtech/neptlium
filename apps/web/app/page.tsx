import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SovereignBackdrop } from '@/components/sovereign-backdrop';
import { SolutionStories } from '@/components/solution-stories';
import { SolutionArt, type EditorialArtKind } from '@/components/solution-art';
import { InvestCollections } from '@/components/invest-collections';
import { CAPITAL_CAPABILITIES, TREASURY_CAPABILITIES, LEARNING_RESOURCES } from '@/lib/content/public-architecture';
import { DISCLOSURES, SITE } from '@/lib/content/site';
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

const principles = [
  ['Identity', 'Know who is acting before anything else happens.'],
  ['Authority', 'Permission is checked on trusted boundaries, never assumed from a screen.'],
  ['Evidence', 'Provider observations stay evidence until they are validated.'],
  ['Reconciliation', 'Financial consequence is resolved explicitly, not implied by status.'],
] as const;

function CapabilityGrid({ links }: { links: readonly { label: string; href: string; description: string }[] }) {
  return <div className={styles.capabilityGrid}>{links.map((link) => <article key={link.href}><h3>{link.label}</h3><p>{link.description}</p><MarketingLink variant="textLink" href={link.href}>Explore {link.label.toLowerCase()} <MarketingIcon name="forward" /></MarketingLink></article>)}</div>;
}

const CAPITAL_ART: Record<string, EditorialArtKind> = {
  '/investments': 'capital-investments',
  '/portfolio': 'capital-portfolio',
  '/allocation': 'capital-allocation',
  '/intelligence': 'capital-intelligence',
};

function CapitalDiscovery() {
  return <div className={styles.capitalDiscovery}>{CAPITAL_CAPABILITIES.map((link) => (
    <article key={link.href}>
      <SolutionArt kind={CAPITAL_ART[link.href]} />
      <div className={styles.capitalDiscoveryCopy}>
        <h3>{link.label}</h3><p>{link.description}</p>
        <MarketingLink variant="textLink" href={link.href}>Explore {link.label.toLowerCase()} <MarketingIcon name="forward" /></MarketingLink>
      </div>
    </article>
  ))}</div>;
}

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
      <section className={styles.section} data-sovereign-plane="capital" aria-labelledby="investors-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Capital / For investors</p><h2 id="investors-title">Understand your capital before you decide what it should do.</h2><p className={styles.sectionLead}>See composition, model a more intentional structure and research the themes behind it, with modeled and executed states kept apart.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/capital">Explore Capital</MarketingLink></div>
          </div>
          <CapitalDiscovery />
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="research-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Investment research / Research only</p><h2 id="research-title">A closer look at the ideas shaping markets.</h2><p className={styles.sectionLead}>Editorial collections organize questions and risks. They do not represent funds, recommendations, customer holdings or available investment products.</p></div>
            <div className={styles.actions}><MarketingLink variant="secondary" href="/investments">All research collections</MarketingLink></div>
          </div>
          <InvestCollections compact />
          <p className={styles.note}>Conceptual industry imagery. No actual companies, customer holdings, returns or investment availability are represented.</p>
        </div>
      </section>
      <section className={styles.section} data-sovereign-plane="platinum" aria-labelledby="business-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Treasury / For businesses</p><h2 id="business-title">Bring liquidity, payments and approvals into one operating view.</h2><p className={styles.sectionLead}>Coordinate obligations and payment intent with authority, policy and evidence visible from request to record.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href="/contact">Discuss Treasury <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={SITE.businessAppUrl}>Treasury access</MarketingLink></div>
          </div>
          <CapabilityGrid links={TREASURY_CAPABILITIES} />
        </div>
      </section>
      <section className={styles.section} aria-labelledby="works-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>How Neptlium works</p><h2 id="works-title">One control philosophy beneath every journey.</h2></div>
            <div className={styles.actions}><MarketingLink variant="secondary" href="/platform">How Neptlium works</MarketingLink></div>
          </div>
          <ol className={styles.steps}>{principles.map(([title, body], index) => <li key={title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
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
          <div><p className={styles.lead}>Understand how Neptlium approaches privacy, security, financial risk and the limits of available services.</p><div className={styles.relatedLinks}><MarketingLink variant="textLink" href="/trust">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/privacy">Privacy <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/risk-disclosure">Risk disclosures <MarketingIcon name="forward" /></MarketingLink></div></div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="resources-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Resources</p>
          <h2 id="resources-title">Learn before you commit.</h2>
          <CapabilityGrid links={LEARNING_RESOURCES} />
        </div>
      </section>
      <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="next-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Next steps</p><h2 id="next-title">Find the right direction for your finances.</h2></div>
          <div><p className={styles.lead}>Create a Neptlium Capital account, sign in to Treasury, or speak with Neptlium about your requirements.</p><div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/contact">Contact us</MarketingLink></div><div className={styles.relatedLinks}><MarketingLink variant="textLink" href={SITE.businessAppUrl}>Treasury access <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href={SITE.personalSignInUrl}>Sign in <MarketingIcon name="forward" /></MarketingLink></div></div>
        </div>
      </section>
      <div className={`${styles.shell} ${styles.disclosure}`}><p>{DISCLOSURES.investment} {DISCLOSURES.business} {DISCLOSURES.general}</p></div>
    </div>
  );
}
