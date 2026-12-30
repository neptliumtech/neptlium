'use client';

import { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { SITE } from '@/lib/content/site';
import styles from './acquisition-guide.module.css';

const journeys = [
  { label: 'Personal', purpose: 'For your own financial position', description: 'Explore Capital, digital asset Portfolio and separate investment research.', requirements: 'Account access, identity verification and product-specific eligibility are separate steps.', preparation: 'Review the financial context and applicable terms; use account access only when ready to proceed.', help: '/contact#capital', explore: '/personal', action: 'Continue to personal account access', destination: SITE.personalSignUpUrl },
  { label: 'Business', purpose: 'For an organization', description: 'Explore business payments, digital asset context, liquidity and Treasury controls.', requirements: 'Organization authority, eligibility and supported financial infrastructure must be established independently.', preparation: 'Identify the organization, its authorized representatives and the payment or liquidity needs you want to discuss.', help: '/contact#treasury', explore: '/business', action: 'Continue to business account access', destination: SITE.businessAppUrl },
  { label: 'Institutional', purpose: 'For complex professional requirements', description: 'Discuss the planned institutional direction and your organizational objectives.', requirements: 'This is a planned offering. Contact does not establish service availability or a mandate.', preparation: 'Outline the organization type, reporting needs and governance requirements without sharing confidential information.', help: '/contact#institutional', explore: '/institutional', action: 'Discuss institutional requirements', destination: '/contact#institutional' },
] as const;

export function AcquisitionGuide() {
  const id = useId();
  const firstChoice = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const journey = selected === null ? null : journeys[selected];
  return (
    <div className={styles.guide}>
      <fieldset className={styles.choices}>
        <legend>Who are you exploring Neptlium for?</legend>
        {journeys.map((item, index) => (
          <label key={item.label} className={styles.option}>
            <input ref={index === 0 ? firstChoice : undefined} type="radio" name={id} checked={selected === index} onChange={() => setSelected(index)} />
            <span><strong>{item.label}</strong><small>{item.purpose}</small></span>
          </label>
        ))}
      </fieldset>
      <div className={styles.result} aria-live="polite">
        {journey ? <>
          <h3>{journey.label} next steps</h3>
          <p>{journey.description}</p>
          <p>{journey.requirements}</p>
          <h4>Before you continue</h4><p>{journey.preparation}</p>
          <div className={styles.actions}>
            <Link href={journey.explore}>Explore {journey.label}</Link>
            <a href={journey.destination}>{journey.action}</a>
            {journey.label !== 'Institutional' && <Link href={journey.help}>Ask about {journey.label}</Link>}
          </div>
          <button type="button" onClick={() => { setSelected(null); firstChoice.current?.focus(); }}>Clear selection</button>
        </> : <><h3>Choose a financial context</h3><p>Compare the options below or select an audience to see its next steps. No personal details are required for this guide.</p></>}
      </div>
      <div className={styles.comparison}>
        <h3>Compare financial contexts</h3>
        <dl>
          {journeys.map(item => <div key={item.label}><dt>{item.label}</dt><dd><strong>{item.purpose}</strong><p>{item.description}</p><p>{item.requirements}</p><p>{item.preparation}</p><Link href={item.explore}>Read about {item.label}</Link></dd></div>)}
        </dl>
      </div>
    </div>
  );
}
