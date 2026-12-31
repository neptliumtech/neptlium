'use client';
import { useState, useId } from 'react';
import Link from 'next/link';
import styles from './financial-experience.module.css';

const examples = {
  'Funds': ['Identify each legal entity and mandate.', 'Identify who may propose and approve a decision.', 'Identify reporting sources and valuation timing.'],
  'Family offices': ['Separate entity and beneficial ownership records.', 'Identify access restrictions for confidential information.', 'Identify liquidity needs and reporting responsibilities.'],
  'Asset managers': ['Separate client mandates and investment restrictions.', 'Identify oversight responsibilities and exceptions.', 'Identify evidence and reporting requirements.'],
} as const;
type Audience = keyof typeof examples;

export function InstitutionalReadiness() {
  const [audience, setAudience] = useState<Audience>('Funds');
  const [reviewed, setReviewed] = useState<number[]>([]);
  const id = useId();
  return <div className={styles.experience}>
    <p className={styles.notice}>Discussion preparation only. This example is not an eligibility assessment, onboarding, an investment mandate or an available institutional service. Choices remain in this page session.</p>
    <div className={styles.controls} role="group" aria-label="Select an institutional example">
      {(Object.keys(examples) as Audience[]).map(item => <button type="button" key={item} aria-pressed={audience === item} onClick={() => { if (audience !== item) { setAudience(item); setReviewed([]); } }}>{item}</button>)}
    </div>
    <div className={styles.panel}>
      <h3>{audience}: discussion checklist</h3>
      <p>Mark topics you have considered in this fictional example. Do not enter confidential information.</p>
      <div className={styles.readinessChecklist} role="group" aria-label="Discussion topics">
        {examples[audience].map((item, index) => <label key={item} htmlFor={id + index}>
          <input id={id + index} type="checkbox" checked={reviewed.includes(index)} onChange={event => setReviewed(previous => event.target.checked ? [...previous, index] : previous.filter(value => value !== index))} />
          <span>{item}</span>
        </label>)}
      </div>
      <p role="status">{reviewed.length} of {examples[audience].length} example topics reviewed. This is not an approval or readiness score.</p>
      <button type="button" className={styles.reset} onClick={() => setReviewed([])}>Reset discussion checklist</button>
      <p><Link href="/contact#institutional">Discuss institutional requirements</Link></p>
    </div>
  </div>;
}
