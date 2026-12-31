import { EditorialMotion } from '@/components/editorial-motion';
import { FinancialGoals } from '@/components/financial-goals';
import { FinancialExperience } from '@/components/financial-experience';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SovereignBackdrop } from '@/components/sovereign-backdrop';
import { SolutionArt } from '@/components/solution-art';
import { SolutionStories } from '@/components/solution-stories';
import { CapabilityDiscovery } from '@/components/capability-discovery';
import { InvestCollections } from '@/components/invest-collections';
import { LEARNING_RESOURCES } from '@/lib/content/public-architecture';
import { DISCLOSURES, SITE } from '@/lib/content/site';
import { createPageMetadata } from '@/lib/seo';
import styles from './home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Financial technology for a clearer way forward',
  description: 'Explore Personal and Business financial technology, digital assets, investment research, Treasury and developing institutional solutions.',
  path: '/',
});

const principles = [
  ['Know where you stand', 'Start with an understandable view of your financial position.'],
  ['Understand your choices', 'Consider objectives, risks and trade-offs before deciding what comes next.'],
  ['Keep decisions clear', 'Know what has been proposed, agreed or completed.'],
  ['Stay informed', 'Seek reliable records and clear next steps as circumstances change.'],
] as const;

function CapabilityGrid({ links }: { links: readonly { label: string; href: string; description: string }[] }) {
  return <div className={styles.capabilityGrid}>{links.map((link) => <article key={link.href}><h3>{link.label}</h3><p>{link.description}</p><MarketingLink variant="textLink" href={link.href}>Explore {link.label.toLowerCase()} <MarketingIcon name="forward" /></MarketingLink></article>)}</div>;
}

export default function HomePage() {
  return (
    <div className={`${styles.page} ${styles.homeLanding}`}>
      <EditorialMotion />
      <section className={`${styles.hero} ${styles.sovereignHero}`} data-sovereign-plane="obsidian" aria-labelledby="home-title">
        <SovereignBackdrop />
        <div className={`${styles.shell} ${styles.heroGrid} ${styles.sovereignHeroGrid}`}>
          <div>
            <p className={styles.eyebrow}>NEPTLIUM / Financial technology</p>
            <h1 id="home-title" data-npt-nts="hero">A clearer way forward in finance.</h1>
            <p className={styles.lead}>Explore your digital assets and investment ideas. Understand business liquidity, payments and financial operations. One Neptlium, two distinct financial workspaces.</p>
            <div className={styles.actions}>
              <MarketingLink variant="primary" href="/solutions">Explore solutions <MarketingIcon name="forward" /></MarketingLink>
              <MarketingLink variant="secondary" href="/company">About Neptlium</MarketingLink>
            </div>
            <p className={styles.signature}>Capital, intelligently managed.</p>
          </div>
        </div>
      </section>
      <section className={styles.section} data-editorial-scene="workspace" aria-labelledby="audience-title" data-depth-transition>
        <div className={styles.shell}>
          <h2 id="audience-title">Choose your financial workspace.</h2>
          <div className={styles.audienceEditorial}>
            {([{ label: 'Personal', href: '/personal', kind: 'capital', description: 'Explore digital asset exposure, research investment ideas and understand financial records.' }, { label: 'Business', href: '/business', kind: 'treasury', description: 'Explore liquidity needs, payment workflows and the controls that govern business finances.' }] as const).map(item => <article key={item.href} className={styles.audienceEditorialCard}>
              <SolutionArt kind={item.kind} wide />
              <div className={styles.audienceEditorialCopy}><h3>{item.label}</h3><p>{item.description}</p><MarketingLink variant="textLink" href={item.href}>Explore {item.label} <MarketingIcon name="forward" /></MarketingLink></div>
            </article>)}
          </div>
          <div className={styles.institutionalIndex}><div><h3>Institutional · Planned</h3><p>Explore our developing institutional direction.</p></div><MarketingLink variant="textLink" href="/institutional">Explore institutional <MarketingIcon name="forward" /></MarketingLink></div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="solutions-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Our solutions</p>
          <h2 id="solutions-title">Different needs. One financial perspective.</h2>
          <SolutionStories />
        </div>
      </section>
      <section className={styles.section} data-editorial-scene="experience" aria-labelledby="experience-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Experience Neptlium</p>
          <h2 id="experience-title">Explore financial decisions before taking action.</h2>
          <FinancialExperience />
        </div>
      <div role="region" className={styles.section} aria-labelledby="goals-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Your financial objectives</p>
          <h2 id="goals-title">Start with what you want to achieve.</h2>
          <FinancialGoals />
        </div>
      </div>
      </section>
      <section className={styles.section} data-sovereign-plane="capital" data-editorial-scene="personal" aria-labelledby="investors-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Capital / For investors</p><h2 id="investors-title">Understand your capital before you decide what it should do.</h2><p className={styles.sectionLead}>Explore digital asset Portfolio separately from investment research. Understand asset risks, financial records and eligibility before taking action. A plan is not a completed investment.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/capital">Explore Capital</MarketingLink></div>
          </div>
          <CapabilityDiscovery audience="capital" compact />
        </div>
      <div role="region" className={`${styles.section} ${styles.tonal}`} aria-labelledby="research-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Investment research</p><h2 id="research-title">A closer look at the ideas shaping markets.</h2><p className={styles.sectionLead}>Editorial collections organize questions and risks. They do not represent funds, recommendations, customer holdings or available investment products.</p></div>
            <div className={styles.actions}><MarketingLink variant="secondary" href="/investments">All research collections</MarketingLink></div>
          </div>
          <InvestCollections compact />
          <p className={styles.note}>Conceptual industry imagery. No actual companies, customer holdings, returns or investment availability are represented.</p>
        </div>
      </div>
      </section>
      <section className={styles.section} data-sovereign-plane="platinum" data-editorial-scene="business" aria-labelledby="business-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>Neptlium Treasury / For businesses</p><h2 id="business-title">Bring liquidity, payments and approvals into one operating view.</h2><p className={styles.sectionLead}>Explore how upcoming obligations, payment needs and the people responsible for them fit into the bigger financial picture.</p></div>
            <div className={styles.actions}><MarketingLink variant="primary" href="/contact#treasury">Discuss Treasury <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={SITE.businessAppUrl}>Treasury access</MarketingLink></div>
          </div>
          <CapabilityDiscovery audience="treasury" compact />
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="approach-title">
        <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
          <div><p className={styles.eyebrow}>Our approach</p><h2 id="approach-title">Clarity before complexity.</h2></div>
          <div><p className={styles.lead}>Financial technology should make information easier to understand, decisions easier to examine and responsibilities clear. That includes being direct about privacy, security, financial risk and the limits of what is available to you.</p><div className={styles.relatedLinks}><MarketingLink variant="textLink" href="/company#our-approach">Our approach <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/trust">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/privacy">Privacy <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href="/risk-disclosure">Risk disclosures <MarketingIcon name="forward" /></MarketingLink></div></div>
        </div>
      <div role="region" className={styles.section} aria-labelledby="works-title">
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <div><p className={styles.eyebrow}>How Neptlium works</p><h2 id="works-title">Understand more. Decide with care.</h2></div>
            <div className={styles.actions}><MarketingLink variant="secondary" href="/platform">How Neptlium works</MarketingLink></div>
          </div>
          <ol className={styles.steps}>{principles.map(([title, body], index) => <li key={title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
        </div>
      </div>
      <div role="region" className={styles.section} aria-labelledby="resources-title">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>Resources</p>
          <h2 id="resources-title">Knowledge for the decisions ahead.</h2>
          <CapabilityGrid links={LEARNING_RESOURCES} />
        </div>
      </div>
      </section>
      <section className={styles.section} data-sovereign-plane="institutional" data-editorial-scene="institutional" aria-labelledby="next-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Next steps</p><h2 id="next-title">Find the right direction for your finances.</h2></div>
          <div><p className={styles.lead}>Explore Personal or Business, review product eligibility, or speak with Neptlium about your requirements.</p><div className={styles.actions}><MarketingLink variant="primary" href={SITE.personalSignUpUrl}>Get started <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/contact">Contact us</MarketingLink></div><div className={styles.relatedLinks}><MarketingLink variant="textLink" href={SITE.businessAppUrl}>Treasury access <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="textLink" href={SITE.personalSignInUrl}>Sign in <MarketingIcon name="forward" /></MarketingLink></div></div>
        </div>
      </section>
      <div className={`${styles.shell} ${styles.disclosure}`}><p>{DISCLOSURES.investment} {DISCLOSURES.business} {DISCLOSURES.general}</p></div>
    </div>
  );
}
