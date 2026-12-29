import { MarketingLink } from './marketing-link';
import { MarketingIcon } from './marketing-icon';
import styles from '@/app/home-elite.module.css';

const scenarios = {
  capital: {
    heading: 'From an investment idea to an informed decision.',
    intro: 'Imagine reviewing a portfolio before deciding whether a different allocation fits your goals.',
    stages: [
      { title: 'Understand', detail: 'Review holdings, concentration and the information you still need.' },
      { title: 'Evaluate', detail: 'Compare an investment objective, its risks, liquidity and time horizon.' },
      { title: 'Decide', detail: 'Consider a proposed allocation and the applicable eligibility and terms.' },
      { title: 'Verify', detail: 'Distinguish an authorized action from a proposed change and any recorded outcome.' },
    ],
    links: [{ label: 'Explore portfolio context', href: '/portfolio' }, { label: 'Compare investment objectives', href: '/investments#plans' }],
  },
  treasury: {
    heading: 'From a business obligation to a clear record.',
    intro: 'Imagine preparing a supplier payment while maintaining visibility over the cash your business needs.',
    stages: [
      { title: 'Understand', detail: 'Identify the upcoming obligation, workspace context and funding requirement.' },
      { title: 'Evaluate', detail: 'Examine payment details, supporting information and applicable controls.' },
      { title: 'Authorize', detail: 'The responsible person reviews the proposal before any eligible action is initiated.' },
      { title: 'Verify', detail: 'Distinguish submission, settlement and reconciliation; keep the outcome in context.' },
    ],
    links: [{ label: 'Explore payment coordination', href: '/payments' }, { label: 'Discuss financial operations', href: '/contact#treasury' }],
  },
} as const;

/** A readable, non-executing illustration of a decision lifecycle. No balances or synthetic account UI. */
export function WorkflowIllustration({ audience }: { audience: keyof typeof scenarios }) {
  const scenario = scenarios[audience];
  return <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="workflow-title">
    <div className={styles.shell}>
      <div className={styles.split}>
        <div><p className={styles.eyebrow}>Illustrative workflow</p><h2 id="workflow-title">{scenario.heading}</h2></div>
        <p className={styles.lead}>{scenario.intro}</p>
      </div>
      <ol className={styles.workflowStages}>
        {scenario.stages.map(({ title, detail }) => <li key={title}><h3>{title}</h3><p>{detail}</p></li>)}
      </ol>
      <p className={styles.note}>Conceptual sequence for understanding financial responsibilities, not a live account, transaction, product demonstration or promise of availability.</p>
      <div className={styles.relatedLinks}>{scenario.links.map(({ href, label }) => <MarketingLink key={href} variant="textLink" href={href}>{label}<MarketingIcon name="forward" /></MarketingLink>)}</div>
    </div>
  </section>;
}
