import { PageContext } from '@/components/page-context';
import Link from 'next/link';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import { PRIMARY_SOLUTIONS } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Contact Neptlium',
  description: 'Ask about Neptlium Capital, Treasury, planned Institutional solutions or general support.',
  path: '/contact',
});

export default function ContactPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="platinum" aria-labelledby="contact-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Contact us</p><h1 id="contact-title">Let's start a conversation.</h1></div>
          <div><p className={styles.lead}>Tell us what you want to understand or accomplish. Email is Neptlium's public contact channel.</p><a className={styles.primary} href={`mailto:${SITE.supportEmail}`}><MarketingIcon name="mail" />{SITE.supportEmail}</a></div>
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="contact-solutions">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><h2 id="contact-solutions">Discuss your financial objectives.</h2><p>Choose a topic to open an email draft. You must send the message yourself; opening a draft does not deliver an inquiry.</p></div>
          <div className={styles.editorialRows}>
            {PRIMARY_SOLUTIONS.map((solution) => <article key={solution.href}><h3>{solution.label}</h3><p>{solution.description}</p><a className={styles.textLink} href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent('Inquiry: ' + solution.label)}`}>Email about {solution.label}<MarketingIcon name="forward" /></a></article>)}
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="support-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <h2 id="support-title">Account access and support.</h2>
          <div><p>For account support, security questions, press or general inquiries, use the public email above. Do not send passwords, private keys, recovery material, identity documents or other sensitive financial or identity information by email.</p><nav aria-label="Account access" className={styles.relatedLinks}><a className={styles.textLink} href={SITE.personalSignInUrl}>Capital sign in <MarketingIcon name="forward" /></a><a className={styles.textLink} href={SITE.businessAppUrl}>Treasury access <MarketingIcon name="forward" /></a><Link href="/privacy" className={styles.textLink}>Privacy <MarketingIcon name="forward" /></Link></nav></div>
        </div>
      </section>
    </div>
    <PageContext route="/contact" />
  </>;
}
