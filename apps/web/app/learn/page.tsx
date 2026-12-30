import { PageContext } from '@/components/page-context';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SolutionArt } from '@/components/solution-art';
import { createPageMetadata } from '@/lib/seo';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({ title: 'Learn — Financial understanding | Neptlium', description: 'Explore practical learning guides on investment research, portfolio understanding, stablecoins and business financial planning.', path: '/learn' });

const guides = [
  { id: 'investing', eyebrow: '01 / Investment research', title: 'Read an investment idea with care.', introduction: 'An interesting theme is a starting point for research, not a reason to invest. Begin by asking what the investment is intended to do and what might prevent it from doing so.', questions: [
    { title: 'Understand the objective', body: 'What is the investment intended to achieve? Which assumptions does the idea depend on, and how would you assess whether those assumptions have changed?' },
    { title: 'Consider the risks', body: 'What could lead to a loss? Think about how a change in business conditions, demand, costs or other assumptions could affect the idea.' },
    { title: 'Review the terms', body: 'Before relying on a specific offering, check the relevant documentation, eligibility, costs, ability to exit and any limitations. A research collection is not an offering.' },
  ], href: '/investments', action: 'Explore research collections' },
  { id: 'portfolio', eyebrow: '02 / Portfolio understanding', title: 'Look beyond the total value.', introduction: 'When you review a portfolio, ask how the parts work together. A single value cannot answer every question about your goals, time horizon or the risks you are taking.', questions: [
    { title: 'Understand the parts', body: 'What do you hold, and what role is each holding intended to serve? Consider whether different holdings depend on similar conditions.' },
    { title: 'Consider flexibility', body: 'What might you need access to, and when? Keep actual holdings, available funds, and hypothetical changes distinct.' },
    { title: 'Separate scenarios from outcomes', body: 'A proposed allocation is a way to examine a possible arrangement. It is not a completed transaction, a prediction or a recommendation to act.' },
  ], href: '/portfolio', action: 'Explore portfolio understanding' },
  { id: 'stablecoins', eyebrow: '03 / Digital asset education', title: 'Understand stablecoins before using them.', introduction: 'Stablecoins aim to track a reference value, such as a national currency. Their market price, issuer arrangements, redemption terms and supported networks can differ. They are not the same as a bank deposit.', questions: [
    { title: 'Check the issuer and reserve evidence', body: 'For USDC, consult Circle’s published reserve reports and redemption terms. Direct redemption has eligibility requirements; third-party access may differ. A reference to USDC is not evidence of a Neptlium partnership.' },
    { title: 'Verify the asset and network', body: 'Confirm the token contract and network with the issuer and receiving service. Similar symbols, bridged assets and unsupported networks can create distinct risks.' },
    { title: 'Understand conversion and custody', body: 'Check fees, liquidity, redemption eligibility and custody responsibilities. Stablecoins can lose their reference value, and a blockchain transaction may be irreversible.' },
    { title: 'Separate education from access', body: 'This guide does not enable transfers, conversion or custody. Any financial operation requires separately verified availability and authorization.' },
  ], href: '/portfolio', action: 'Explore digital asset Portfolio' },
  { id: 'business-finances', eyebrow: '04 / Business finances', title: 'Make financial obligations easier to understand.', introduction: 'A useful business finance review begins with the resources, responsibilities and obligations that need attention. Consider the timing and reliability of the information you use.', questions: [
    { title: 'Identify what is due', body: 'Which commitments are coming up, which are already recorded, and what information is needed to understand them?' },
    { title: 'Distinguish information from permission', body: 'Who is responsible for reviewing a payment? Seeing a request or an estimate does not mean that it is authorized or complete.' },
    { title: 'Follow the record', body: 'Check the relevant status and evidence before treating an action as completed. A planned or submitted payment is not necessarily settled.' },
  ], href: '/treasury', action: 'Explore Treasury' },
] as const;

export default function LearnPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="paper" aria-labelledby="learn-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Neptlium / Learn</p><h1 id="learn-title">Understand more before you decide.</h1><p className={styles.lead}>Practical questions for exploring investments, understanding digital assets and stablecoins, and making sense of business finances.</p><div className={styles.actions}><MarketingLink href="#investing" variant="primary">Start learning <MarketingIcon name="forward" /></MarketingLink><MarketingLink href="/investments" variant="secondary">Explore investment research</MarketingLink></div></div>
          <SolutionArt kind="capital-intelligence" priority />
        </div>
      </section>
      <section className={styles.section} aria-labelledby="learn-guides">
        <div className={styles.shell}><p className={styles.eyebrow}>Learning library</p><h2 id="learn-guides">Choose a topic.</h2>
          <nav aria-label="Learning guides" className={styles.capabilityGrid}>{guides.map(guide => <article key={guide.id}><h3>{guide.title}</h3><p>{guide.introduction}</p><MarketingLink href={`#${guide.id}`} variant="textLink">Read the guide <MarketingIcon name="forward" /></MarketingLink></article>)}</nav>
        </div>
      </section>
      {guides.map((guide, index) => <section key={guide.id} id={guide.id} className={`${styles.section} ${styles.contactTopic}${index % 2 === 0 ? ' ' + styles.tonal : ''}`} aria-labelledby={`${guide.id}-title`}>
        <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
          <div><p className={styles.eyebrow}>{guide.eyebrow}</p><h2 id={`${guide.id}-title`}>{guide.title}</h2><p className={styles.lead}>{guide.introduction}</p><MarketingLink href={guide.href} variant="textLink">{guide.action} <MarketingIcon name="forward" /></MarketingLink></div>
          <div className={styles.editorialRows}>{guide.questions.map(question => <article key={question.title}><h3>{question.title}</h3><p>{question.body}</p></article>)}</div>
        </div>
      </section>)}
      <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="learn-next"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Continue exploring</p><h2 id="learn-next">Keep knowledge and action distinct.</h2></div><div><p className={styles.lead}>These guides are educational and do not establish eligibility or financial advice. Confirm the terms and availability of any specific service before proceeding.</p><MarketingLink href="/trust" variant="textLink">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink></div></div></section>
    </div>
    <PageContext route="/learn" />
  </>;
}
