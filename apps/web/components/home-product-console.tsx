import styles from '@/app/home-elite.module.css';

// Mirrors the Neptlium Capital application structure (apps/app dashboard navigation and
// overview vocabulary). It shows product states, never balances, holdings or outcomes.
const NAV = ['Overview', 'Portfolio', 'Invest', 'Capital', 'Activity'] as const;
const STATES = [
  ['Available', 'Ready for supported use'],
  ['Reserved', 'Committed, not yet final'],
  ['Funding', 'Received, awaiting confirmation'],
] as const;
const LIFECYCLE = ['Modeled', 'Proposed', 'Approved', 'Submitted', 'Settled', 'Reconciled'] as const;
const CURRENT_STAGE = 1;

/** Illustrative, labelled product composition for the homepage hero. Not customer data. */
export function HomeProductConsole() {
  return (
    <figure className={styles.console}>
      <div className={styles.consoleFrame} aria-hidden="true">
        <div className={styles.consoleBar}>
          <span>Neptlium Capital</span>
          <span className={styles.consoleTag}>Illustrative interface</span>
        </div>
        <div className={styles.consoleBody}>
          <ul className={styles.consoleNav}>
            {NAV.map((item, index) => <li key={item} data-active={index === 0 ? 'true' : undefined}>{item}</li>)}
          </ul>
          <div className={styles.consoleMain}>
            <div className={styles.consoleHead}>
              <small>Overview</small>
              <strong>Capital breakdown</strong>
            </div>
            <dl className={styles.consoleStates}>
              {STATES.map(([label, meaning]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd><strong>Unknown</strong><span>{meaning}</span></dd>
                </div>
              ))}
            </dl>
            <p className={styles.consoleHint}>Values appear only from verified records. Unknown is never shown as zero.</p>
            <div className={styles.consoleLifecycle}>
              <small>Allocation · {LIFECYCLE[CURRENT_STAGE]}</small>
              <ol>
                {LIFECYCLE.map((stage, index) => (
                  <li key={stage} data-state={index < CURRENT_STAGE ? 'done' : index === CURRENT_STAGE ? 'current' : 'next'}>
                    <i />
                    <span>{stage}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className={styles.consoleAttention}>
              <small>Needs your attention</small>
              <strong>Review the proposed allocation before anything is approved.</strong>
            </div>
          </div>
        </div>
      </div>
      <figcaption>
        Illustrative interface based on the Neptlium Capital product structure: capital shown by state and an allocation that
        remains a proposal until it is approved, submitted, settled and reconciled. Not customer data.
      </figcaption>
    </figure>
  );
}
