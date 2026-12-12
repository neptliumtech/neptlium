'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import styles from '@/app/corporate.module.css';

// Mirrors the Neptlium Capital application vocabulary (apps/app dashboard: Overview and
// Allocations). It shows product states and lifecycle stages, never balances, holdings or outcomes.
const STATES = [
  ['Available', 'Ready for supported use', 'complete'],
  ['Reserved', 'Committed, not yet final', 'pending'],
  ['Funding', 'Received, awaiting confirmation', 'processing'],
] as const;
const LIFECYCLE = ['Modeled', 'Proposed', 'Approved', 'Submitted', 'Settled', 'Reconciled'] as const;
const CURRENT_STAGE = 1;
const VIEWS = ['Overview', 'Allocations'] as const;
type View = (typeof VIEWS)[number];

/** Illustrative, labelled product composition for the homepage hero. Not customer data. */
export function HomeProductConsole() {
  const [view, setView] = useState<View>('Overview');
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (index + step + VIEWS.length) % VIEWS.length;
    setView(VIEWS[next]);
    tabs.current[next]?.focus();
  };

  return (
    <figure className={styles.console} aria-label="Illustrative Neptlium Capital interface">
      <div className={styles.consoleChrome}>
        <span>Neptlium Capital</span>
        <span className={styles.consoleTag}>Illustrative</span>
      </div>
      <div className={styles.consoleTabs} role="tablist" aria-label="Illustrative Capital views">
        {VIEWS.map((label, index) => (
          <button
            key={label}
            ref={(node) => { tabs.current[index] = node; }}
            id={`${id}-tab-${index}`}
            type="button"
            role="tab"
            aria-selected={view === label}
            aria-controls={`${id}-panel-${index}`}
            tabIndex={view === label ? 0 : -1}
            onClick={() => setView(label)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={styles.consoleViews}>
        <div
          id={`${id}-panel-0`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-0`}
          className={styles.consoleView}
          data-active={view === 'Overview' ? 'true' : 'false'}
          inert={view !== 'Overview'}
        >
          <p className={styles.consoleTitle}>Capital by state</p>
          <ul className={styles.consoleStates}>
            {STATES.map(([label, meaning, tone]) => (
              <li key={label} data-tone={tone}>
                <i aria-hidden="true" />
                <strong>{label}</strong>
                <span>{meaning}</span>
              </li>
            ))}
          </ul>
          <p className={styles.consoleHint}>Amounts appear only from verified records. Unknown is never shown as zero.</p>
        </div>
        <div
          id={`${id}-panel-1`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-1`}
          className={styles.consoleView}
          data-active={view === 'Allocations' ? 'true' : 'false'}
          inert={view !== 'Allocations'}
        >
          <p className={styles.consoleTitle}>Allocation · {LIFECYCLE[CURRENT_STAGE]}</p>
          <ol className={styles.consoleLifecycle}>
            {LIFECYCLE.map((stage, index) => (
              <li key={stage} data-state={index < CURRENT_STAGE ? 'done' : index === CURRENT_STAGE ? 'current' : 'next'}>
                <i aria-hidden="true" />
                <span>{stage}</span>
              </li>
            ))}
          </ol>
          <div className={styles.consoleAttention}>
            <small>Needs your attention</small>
            <strong>Review the proposed allocation before anything is approved.</strong>
          </div>
        </div>
      </div>
      <figcaption>
        Illustrative interface based on the Neptlium Capital product structure. Not customer data.
      </figcaption>
    </figure>
  );
}
