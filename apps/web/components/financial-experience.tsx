'use client';
import { useState, useId } from 'react';
import Link from 'next/link';
import styles from './financial-experience.module.css';

const scenarios = {
  portfolio: { title: 'Digital asset Portfolio', rows: [['Stablecoin holdings', '10000'], ['Other digital assets', '15000']], href: '/portfolio', detail: 'Market values are illustrative, not settled cash or guaranteed redemption values.' },
  treasury: { title: 'Business Treasury', rows: [['Available', '300000'], ['Reserved', '75000'], ['Pending settlement', '50000']], href: '/treasury', detail: 'Pending settlement is distinct from available liquidity. No balance is connected.' },
} as const;
// Parse the synthetic input directly into integer cents, without decimal multiplication.
// The explicit six-digit limit keeps every calculation within safe integer bounds.
function parseExampleCents(value: string): number | null {
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 ? cents : null;
}
const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export function FinancialExperience({ initialMode = 'portfolio' }: { initialMode?: 'portfolio' | 'payments' | 'treasury' }) {
  const [mode, setMode] = useState<'portfolio' | 'payments' | 'treasury'>(initialMode);
  const [amount, setAmount] = useState('1000');
  const [marketChange, setMarketChange] = useState(0);
  const [stablecoinChange, setStablecoinChange] = useState(0);
  const [obligation, setObligation] = useState('25000');
  const id = useId();
  const parsedAmount = parseExampleCents(amount);
  const valid = parsedAmount !== null;
  const cents = parsedAmount ?? 0;
  const fee = Math.round(cents / 500);
  const scenario = mode === 'payments' ? null : scenarios[mode];
  const parsedObligation = parseExampleCents(obligation);
  const obligationValid = parsedObligation !== null;
  const obligationCents = parsedObligation ?? 0;
  // Independent educational models: never read account data or send an instruction.
  const modeledStablecoinValue = Math.round(1000000 * (100 + stablecoinChange) / 100);
  const modeledOtherValue = Math.round(1500000 * (100 + marketChange) / 100);
  const modeledAssetValue = modeledStablecoinValue + modeledOtherValue;
  const remainingLiquidity = 30000000 - obligationCents;
  const modeledDelta = modeledAssetValue - 2500000;
  const total = scenario?.rows.reduce((sum, [, value]) => sum + Number(value) * 100, 0) ?? 0;
  return <div className={styles.experience}>
    <p className={styles.notice}>Illustrative experience — synthetic data only. No account, provider or transaction is connected.</p>
    <div className={styles.controls} role="group" aria-label="Choose financial demonstration">
      {(['portfolio', 'payments', 'treasury'] as const).map(item => <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>{item === 'portfolio' ? 'Portfolio' : item === 'payments' ? 'Payments' : 'Treasury'}</button>)}
    </div>
    <div className={styles.panel} aria-live="polite">
      {scenario ? <><h3>{scenario.title}</h3><p className={styles.total}><span>{mode === 'portfolio' ? 'Total illustrative digital asset value' : 'Illustrative liquidity across states'}</span><strong>{money(total)}</strong></p><dl>{scenario.rows.map(([label, value]) => { const valueCents = Number(value) * 100; const proportion = valueCents / total * 100; return <div key={label} className={styles.breakdown}><dt>{label}</dt><dd>{money(valueCents)} <small>({proportion.toFixed(1)}%)</small></dd><dd className={styles.chart} aria-hidden="true"><svg className={styles.bar} viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="100" height="4" className={styles.track}/><rect width={proportion} height="4" className={styles.fill}/></svg></dd></div>; })}</dl><p>{scenario.detail}</p>{mode === 'portfolio' ? <div className={styles.model}>
        <h4>Explore a price-change scenario</h4>
        <p>Change the illustrative value of other digital assets and separately model a stablecoin price deviation. This simplified model is not a forecast, redemption quote or assessment of any issuer.</p>
        <div className={styles.controls} role="group" aria-label="Other digital asset price change">
          {[-20, 0, 20].map(change => <button key={change} type="button" aria-pressed={marketChange === change} onClick={() => setMarketChange(change)}>{change > 0 ? '+' : ''}{change}%</button>)}
        </div>
        <p>Stablecoin price deviation from the illustrative baseline</p>
        <div className={styles.controls} role="group" aria-label="Stablecoin price deviation">
          {[-10, -2, 0].map(change => <button key={change} type="button" aria-pressed={stablecoinChange === change} onClick={() => setStablecoinChange(change)}>Stablecoin {change}%</button>)}
        </div>
        <button className={styles.reset} type="button" onClick={() => { setMarketChange(0); setStablecoinChange(0); }}>Reset price scenario</button>
        <figure className={styles.comparison} aria-label="Illustrative baseline and modeled asset value comparison">
          <figcaption>Baseline versus modeled value</figcaption>
          {[['Baseline', 2500000], ['Modeled', modeledAssetValue]].map(([label, value]) => <div className={styles.comparisonRow} key={label}><span>{label}</span><strong>{money(Number(value))}</strong><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" className={styles.track}/><rect width={Number(value) / Math.max(2500000, modeledAssetValue) * 100} height="6" className={styles.fill}/></svg></div>)}
          <p>Modeled change: {modeledDelta > 0 ? '+' : ''}{(modeledDelta / 2500000 * 100).toFixed(1)}%</p>
        </figure>
        <dl><div><dt>Modeled stablecoin value</dt><dd>{money(modeledStablecoinValue)}</dd></div><div><dt>Modeled other digital asset value</dt><dd>{money(modeledOtherValue)}</dd></div><div><dt>Modeled digital asset value</dt><dd aria-label={'Modeled digital asset value: ' + money(modeledAssetValue)}>{money(modeledAssetValue)} <small>modeled</small></dd></div><div><dt>Change from baseline</dt><dd>{money(modeledAssetValue - 2500000)}</dd></div></dl>
        <p>No holdings are bought, sold or reallocated.</p>
      </div> : <div className={styles.model}>
        <h4>Explore an upcoming obligation</h4>
        <label htmlFor={id + '-obligation'}>Hypothetical obligation in USD</label>
        <input id={id + '-obligation'} inputMode="decimal" value={obligation} onChange={event => setObligation(event.target.value)} aria-invalid={!obligationValid} aria-describedby={id + '-obligation-help'} />
        <p id={id + '-obligation-help'}>Enter a positive amount up to 999999.99. Reserved and pending funds are excluded from this calculation.</p>
        {obligationValid ? <><figure className={styles.comparison} aria-label="Illustrative obligation coverage">
          <figcaption>Obligation coverage from available liquidity</figcaption>
          <svg className={styles.coverage} viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" className={styles.track}/><rect width={Math.min(100, 30000000 / obligationCents * 100)} height="6" className={styles.fill}/></svg>
          <p>{Math.min(100, 30000000 / obligationCents * 100).toFixed(1)}% covered · Reserved and pending funds excluded</p>
        </figure><dl><div><dt>Modeled remaining available liquidity</dt><dd>{money(Math.max(0, remainingLiquidity))}</dd></div><div><dt>Modeled funding shortfall</dt><dd>{money(Math.max(0, -remainingLiquidity))}</dd></div></dl></> : <p>Enter a valid obligation to calculate an example.</p>}
        <p>No payment is requested, approved or submitted.</p>
      </div>}<Link href={scenario.href}>Explore {scenario.title}</Link></> : <><h3>Payment estimate</h3><label htmlFor={id}>Example amount in USD</label><input id={id} inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} aria-invalid={!valid} aria-describedby={id + '-help'} /><p id={id + '-help'}>Enter a positive amount up to 999999.99 with at most two decimal places.</p>{valid ? <dl><div><dt>Example amount</dt><dd>{money(cents)}</dd></div><div><dt>Hypothetical fee (0.2%)</dt><dd>{money(fee)}</dd></div><div><dt>Illustrative recipient amount</dt><dd>{money(cents - fee)}</dd></div></dl> : <p>Enter a valid amount to calculate an example.</p>}<p>The hypothetical fee is rounded to the nearest cent. The recipient amount is the example amount less that fee. This is not a provider quote or approved pricing.</p><Link href="/payments">Explore payments</Link></>}
    </div>
  </div>;
}
