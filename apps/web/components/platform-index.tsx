import Link from 'next/link';
import { MarketingIcon } from './marketing-icon';
import { CAPITAL_CAPABILITIES, PUBLIC_OFFERINGS, TREASURY_CAPABILITIES } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';
import styles from '@/app/home-elite.module.css';

// Public availability wording is derived from the PUBLIC_OFFERINGS register, never asserted here.
const AVAILABILITY: Record<string, string> = {
  'account-access-described': 'Account access',
  'information-only': 'Developer resources',
  planned: 'Planned',
};

const FAMILIES = [
  {
    href: '/capital', audience: 'For individuals', title: 'Neptlium Capital',
    body: 'Investing, portfolios and personal capital, understood in context before you decide what comes next.',
    links: CAPITAL_CAPABILITIES,
  },
  {
    href: '/treasury', audience: 'For organizations', title: 'Neptlium Treasury',
    body: 'Liquidity, upcoming obligations, payments and approvals brought into one operating view.',
    links: TREASURY_CAPABILITIES,
  },
  {
    href: '/infrastructure', audience: 'For builders', title: 'Neptlium Infrastructure',
    body: 'Payment surfaces, APIs and developer documentation, without moving financial authority into public clients.',
    links: [
      { label: 'Developer documentation', href: SITE.docsUrl },
      { label: 'System status', href: SITE.statusUrl },
    ],
  },
  {
    href: '/institutional', audience: 'For institutions', title: 'Neptlium Institutional',
    body: 'A developing direction for funds, family offices and asset managers with complex requirements.',
    links: [{ label: 'Discuss requirements', href: '/contact' }],
  },
] as const;

const FOUNDATION = ['Identity', 'Authority', 'Evidence', 'Ledger', 'Reconciliation', 'Audit'] as const;

/** The product family as one structured index, shared by the homepage and /products. */
export function PlatformIndex({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={styles.platform}>
      <div className={styles.platformIndex}>
        {FAMILIES.map((family) => {
          const availability = PUBLIC_OFFERINGS.find((offering) => offering.href === family.href)?.availability;
          return (
            <article key={family.href} className={styles.platformFamily}>
              <p className={styles.platformMeta}>
                <span>{family.audience}</span>
                {availability ? <span className={styles.platformStatus} data-availability={availability}>{AVAILABILITY[availability] ?? 'Information'}</span> : null}
              </p>
              <Heading>{family.title}</Heading>
              <p>{family.body}</p>
              <ul>
                {family.links.map((link) => (
                  <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
                ))}
              </ul>
              <Link className={styles.platformLink} href={family.href} aria-label={`Explore ${family.title}`}>
                Explore <MarketingIcon name="forward" />
              </Link>
            </article>
          );
        })}
      </div>
      <div className={styles.foundation}>
        <p>One foundation beneath every experience</p>
        <ol>
          {FOUNDATION.map((item, index) => <li key={item}><span>{String(index + 1).padStart(2, '0')}</span>{item}</li>)}
        </ol>
      </div>
    </div>
  );
}
