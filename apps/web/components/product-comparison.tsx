import Link from 'next/link';
import styles from './product-comparison.module.css';

const domains = [
  { name: 'Capital', href: '/capital', purpose: 'Understand your personal financial position.', context: 'Cash availability, activity and financial resources.', boundary: 'Account access does not establish funding or withdrawal eligibility.' },
  { name: 'Portfolio', href: '/portfolio', purpose: 'Understand digital asset holdings.', context: 'Tokens, stablecoins, networks, wallets and valuation.', boundary: 'Market values are not available cash; network and custody support are conditional.' },
  { name: 'Investments', href: '/investments', purpose: 'Research investment opportunities and risks.', context: 'Investment themes, objectives and underlying exposures.', boundary: 'Research is not an offer, personalized advice or access to execution.' },
  { name: 'Treasury', href: '/treasury', purpose: 'Understand organizational liquidity and obligations.', context: 'Available, reserved and pending funds; approval responsibilities.', boundary: 'Organization authority and service eligibility must be verified separately.' },
  { name: 'Payments', href: '/payments', purpose: 'Understand how a payment progresses.', context: 'Recipient, amount, fees, authorization and settlement evidence.', boundary: 'A submitted instruction is not proof of settlement. Supported rails and pricing require confirmation.' },
  { name: 'Institutional', href: '/institutional', purpose: 'Discuss complex professional financial requirements.', context: 'Planned direction for mandates, oversight and reporting.', boundary: 'Planned only. An inquiry does not establish a service or mandate.' },
] as const;

export function ProductComparison() {
  return (
    <section className={styles.section} aria-label="Compare financial domains">
      <div className={styles.shell}>
        <h2>Compare financial domains.</h2>
        <p className={styles.intro}>Choose by objective, not by an assumption of financial access. These descriptions explain distinct contexts; they are not a list of activated services.</p>
        <div className={styles.grid}>
          {domains.map(domain => (
            <article key={domain.href} className={styles.domain}>
              <h3>{domain.name}</h3>
              <p>{domain.purpose}</p>
              <dl>
                <dt>What to explore</dt><dd>{domain.context}</dd>
                <dt>Availability boundary</dt><dd>{domain.boundary}</dd>
              </dl>
              <Link href={domain.href}>Explore {domain.name}</Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
