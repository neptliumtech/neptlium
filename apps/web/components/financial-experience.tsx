'use client';
import { useState, useId } from 'react';
import Link from 'next/link';
import styles from './financial-experience.module.css';

const scenarios = {
  portfolio: { title: 'Digital asset Portfolio', rows: [['Stablecoin holdings', '10000'], ['Other digital assets', '15000']], href: '/portfolio', detail: 'Market values are illustrative, not settled cash or guaranteed redemption values.' },
  treasury: { title: 'Business Treasury', rows: [['Available', '300000'], ['Reserved', '75000'], ['Pending settlement', '50000']], href: '/treasury', detail: 'Pending settlement is distinct from available liquidity. No balance is connected.' },
} as const;
const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export function FinancialExperience({ initialMode = 'portfolio' }: { initialMode?: 'portfolio' | 'payments' | 'treasury' }) {
  const [mode, setMode] = useState<'portfolio' | 'payments' | 'treasury'>(initialMode);
  const [amount, setAmount] = useState('1000');
  const id = useId();
  const valid = /^\d{1,6}(?:\.\d{1,2})?$/.test(amount) && Number(amount) > 0;
  const cents = valid ? Math.round(Number(amount) * 100) : 0;
  const fee = Math.round(cents / 500);
  const scenario = mode === 'payments' ? null : scenarios[mode];
  const total = scenario?.rows.reduce((sum, [, value]) => sum + Number(value) * 100, 0) ?? 0;
  return <div className={styles.experience}>
    <p className={styles.notice}>Illustrative experience — synthetic data only. No account, provider or transaction is connected.</p>
    <div className={styles.controls} role="group" aria-label="Choose financial demonstration">
      {(['portfolio', 'payments', 'treasury'] as const).map(item => <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>{item === 'portfolio' ? 'Portfolio' : item === 'payments' ? 'Payments' : 'Treasury'}</button>)}
    </div>
    <div className={styles.panel} aria-live="polite">
      {scenario ? <><h3>{scenario.title}</h3><p className={styles.total}><span>{mode === 'portfolio' ? 'Total illustrative digital asset value' : 'Illustrative liquidity across states'}</span><strong>{money(total)}</strong></p><dl>{scenario.rows.map(([label, value]) => { const valueCents = Number(value) * 100; const proportion = valueCents / total * 100; return <div key={label} className={styles.breakdown}><dt>{label}</dt><dd>{money(valueCents)} <small>({proportion.toFixed(1)}%)</small></dd><svg className={styles.bar} viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="4" className={styles.track}/><rect width={proportion} height="4" className={styles.fill}/></svg></div>; })}</dl><p>{scenario.detail}</p><Link href={scenario.href}>Explore {scenario.title}</Link></> : <><h3>Payment estimate</h3><label htmlFor={id}>Example amount in USD</label><input id={id} inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} aria-invalid={!valid} aria-describedby={id + '-help'} /><p id={id + '-help'}>Enter a positive amount up to 999999.99 with at most two decimal places.</p>{valid ? <dl><div><dt>Example amount</dt><dd>{money(cents)}</dd></div><div><dt>Hypothetical fee (0.2%)</dt><dd>{money(fee)}</dd></div><div><dt>Illustrative recipient amount</dt><dd>{money(cents - fee)}</dd></div></dl> : <p>Enter a valid amount to calculate an example.</p>}<p>This is not a provider quote or approved pricing.</p><Link href="/payments">Explore payments</Link></>}
    </div>
  </div>;
}
