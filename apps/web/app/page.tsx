import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SovereignBackdrop } from '@/components/sovereign-backdrop';
import { CapabilityDiscovery } from '@/components/capability-discovery';
import { InvestCollections } from '@/components/invest-collections';
import { HomeProductConsole } from '@/components/home-product-console';
import { PlatformIndex } from '@/components/platform-index';
import { DISCLOSURES, SITE } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';
import styles from './home-elite.module.css';
import corp from './corporate.module.css';

export const metadata = createPageMetadata({
  title: 'Capital, intelligently managed',
  description: 'Neptlium is a capital operating platform for individuals and organizations: Neptlium Capital for personal investing and portfolios, Neptlium Treasury for business finances, and a developing institutional direction.',
  path: '/',
});

const principles = [
  ['Know where you stand', 'Start with an understandable view of your financial position, including what is not yet known.'],
  ['Understand your choices', 'Consider objectives, risks and trade-offs before deciding what comes next.'],
  ['Keep decisions clear', 'Know what has been modeled, proposed, approved or completed, and by whom.'],
  ['Stay informed', 'Rely on clear records and next steps as circumstances change.'],
] as const;

const paymentStages = [
  ['Draft', 'A request records who is paid, why and from where.'],
  ['Policy checked', 'Organizational rules are evaluated before anyone approves.'],
  ['Approved', 'The people with authority make an explicit decision.'],
  ['Submitted', 'The approved instruction is sent. It is not yet final.'],
  ['Settled', 'Confirmation that the movement completed.'],
  ['Reconciled', 'The outcome matches the record that authorized it.'],
] as const;

export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={`${styles.hero} ${styles.sovereignHero} ${corp.hero}`} data-sovereign-plane="obsidian" aria-labelledby="home-title">
        <SovereignBackdrop />
        <div className={`${styles.shell} ${styles.heroGrid} ${styles.sovereignHeroGrid} ${corp.heroGrid}`}>
          <div className={corp.heroCopy}>
            <h1 id="home-title" data-npt-nts="hero">Capital, intelligently managed.</h1>
            <p className={`${styles.lead} ${corp.heroLead}`}>One platform for individuals and organizations to understand, plan and coordinate capital, from personal investing and portfolios to treasury and payments.</p>
            <div className={`${styles.actions} ${corp.heroActions}`}>
              <MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink>
              <MarketingLink variant="secondary" href="/products">Explore products</MarketingLink>
            </div>
            <p className={corp.heroAside}>For organizations: <a href={SITE.businessAppUrl}>Treasury access</a></p>
          </div>
          <HomeProductConsole />
        </div>
      </section>

      <section className={styles.section} id="platform" aria-labelledby="platform-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>The Neptlium platform</p><h2 id="platform-title">Different needs. One financial perspective.</h2></div>
            <p className={styles.sectionLead}>Personal capital, organizational treasury and the infrastructure beneath them share one foundation, so every experience holds the same standard for who can act, what was decided and what actually happened.</p>
          </div>
          <PlatformIndex />
        </div>
      </section>

      <section className={styles.section} data-sovereign-plane="capital" aria-labelledby="investors-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Capital / For individuals</p><h2 id="investors-title">Understand your capital before you decide what it should do.</h2><p className={styles.sectionLead}>Explore investment ideas, understand the shape of your portfolio and consider how it could evolve. A plan is not a completed investment.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/capital">Explore Capital</MarketingLink></div>
          </div>
          <CapabilityDiscovery audience="capital" />
        </div>
      </section>

      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="research-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Investment research</p><h2 id="research-title">A closer look at the ideas shaping markets.</h2><p className={styles.sectionLead}>Editorial collections organize questions and risks. They do not represent funds, recommendations, customer holdings or available investment products.</p></div>
            <div className={styles.actions}><MarketingLink variant="secondary" href="/investments">All research collections</MarketingLink><MarketingLink variant="secondary" href="/learn">Learn the fundamentals</MarketingLink></div>
          </div>
          <InvestCollections compact />
          <p className={styles.note}>Conceptual industry imagery. No actual companies, customer holdings, returns or investment availability are represented.</p>
        </div>
      </section>

      <section className={styles.section} data-sovereign-plane="platinum" aria-labelledby="business-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Treasury / For organizations</p><h2 id="business-title">Bring liquidity, payments and approvals into one operating view.</h2><p className={styles.sectionLead}>Explore how upcoming obligations, payment needs and the people responsible for them fit into the bigger financial picture.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href="/contact#treasury">Discuss Treasury <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={SITE.businessAppUrl}>Treasury access</MarketingLink></div>
          </div>
          <CapabilityDiscovery audience="treasury" />
        </div>
      </section>

      <section className={styles.section} data-sovereign-plane="obsidian" aria-labelledby="payments-title">
        <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
          <div>
            <p className={styles.eyebrow}>Payments and infrastructure</p>
            <h2 id="payments-title">Every payment keeps its authority and its evidence.</h2>
            <p className={styles.sectionLead}>Payment requests move through explicit stages, from policy checks and approval to submission, settlement and reconciliation. Each stage stays visible on the record, and none is presented as another.</p>
            <div className={styles.relatedLinks}>
              <MarketingLink variant="textLink" href="/payments">Explore payments <MarketingIcon name="forward" /></MarketingLink>
              <MarketingLink variant="textLink" href="/infrastructure">Infrastructure <MarketingIcon name="forward" /></MarketingLink>
              <MarketingLink variant="textLink" href={SITE.docsUrl}>Developer documentation <MarketingIcon name="diagonal" /></MarketingLink>
            </div>
          </div>
          <figure className={corp.stageList}>
            <ol>
              {paymentStages.map(([stage, meaning], index) => (
                <li key={stage}><span>{String(index + 1).padStart(2, '0')}</span><strong>{stage}</strong><p>{meaning}</p></li>
              ))}
            </ol>
            <figcaption>Illustrative lifecycle. Supported payment methods, assets and networks depend on product availability and eligibility.</figcaption>
          </figure>
        </div>
      </section>

      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="approach-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignStart}`}>
            <div><p className={styles.eyebrow}>Security, transparency and responsible access</p><h2 id="approach-title">Clarity before complexity.</h2></div>
            <div>
              <p className={styles.lead}>Financial technology should make information easier to understand, decisions easier to examine and responsibilities clear. That includes being direct about privacy, security, financial risk and the limits of what is available to you.</p>
              <div className={styles.relatedLinks}>
                <MarketingLink variant="textLink" href="/trust">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink>
                <MarketingLink variant="textLink" href="/security">Security <MarketingIcon name="forward" /></MarketingLink>
                <MarketingLink variant="textLink" href="/platform">How Neptlium works <MarketingIcon name="forward" /></MarketingLink>
                <MarketingLink variant="textLink" href="/risk-disclosure">Risk disclosures <MarketingIcon name="forward" /></MarketingLink>
              </div>
            </div>
          </div>
          <ol className={styles.steps}>{principles.map(([title, body], index) => <li key={title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
        </div>
      </section>

      <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="next-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Next steps</p><h2 id="next-title">Find the right direction for your finances.</h2></div>
            <p className={styles.sectionLead}>Personal accounts, organization access and institutional conversations each have their own entry point.</p>
          </div>
          <div className={corp.entryPaths}>
            <article>
              <p className={corp.entryLabel}>Individuals</p>
              <h3>Open a Neptlium Capital account.</h3>
              <p>Create an account to explore Capital, or sign in to continue where you left off.</p>
              <div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={SITE.personalSignInUrl}>Sign in</MarketingLink></div>
            </article>
            <article>
              <p className={corp.entryLabel}>Organizations</p>
              <h3>Return to Treasury or discuss your requirements.</h3>
              <p>Treasury access is provided for organizations that have been set up.</p>
              <div className={styles.actions}><MarketingLink variant="secondary" href={SITE.businessAppUrl}>Treasury access</MarketingLink><MarketingLink variant="secondary" href="/contact#treasury">Discuss Treasury</MarketingLink></div>
            </article>
            <article>
              <p className={corp.entryLabel}>Institutional · Planned</p>
              <h3>Share your professional requirements.</h3>
              <p>Neptlium Institutional is a developing direction. Conversations do not imply availability.</p>
              <div className={styles.actions}><MarketingLink variant="secondary" href="/contact">Contact us</MarketingLink></div>
            </article>
          </div>
        </div>
      </section>
      <div className={`${styles.shell} ${styles.disclosure}`}><p>{DISCLOSURES.investment} {DISCLOSURES.business} {DISCLOSURES.general}</p></div>
    </div>
  );
}
