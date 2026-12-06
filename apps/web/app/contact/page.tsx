import { PageContext } from '@/components/page-context';
import { MarketingIcon } from '@/components/marketing-icon';
import { MarketingLink } from '@/components/marketing-link';
import { createPageMetadata } from '@/lib/seo';
import { SITE } from '@/lib/content/site';
import styles from '../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Contact Neptlium',
  description: 'Contact Neptlium about Capital, Treasury, planned Institutional solutions, support or media inquiries.',
  path: '/contact',
});

const inquiries = [
  { id: 'capital', title: 'Capital', description: 'Questions about personal accounts, investment research or understanding the Capital experience.', subject: 'Capital inquiry', action: 'Email about Capital' },
  { id: 'treasury', title: 'Treasury', description: 'Discuss your organization’s payment requirements, liquidity visibility and financial operations.', subject: 'Treasury business inquiry', action: 'Email about Treasury' },
  { id: 'institutional', title: 'Institutional', description: 'Discuss professional financial requirements and express interest in our planned direction.', subject: 'Institutional expression of interest', action: 'Email about Institutional' },
  { id: 'support', title: 'Account support', description: 'Get help with account access, security concerns or questions about your experience.', subject: 'Account support inquiry', action: 'Email support' },
  { id: 'partnerships', title: 'Strategic collaboration', description: 'Discuss potential partnerships and professional collaboration with Neptlium.', subject: 'Strategic collaboration inquiry', action: 'Email about collaboration' },
  { id: 'media', title: 'Press and media', description: 'Request company information or discuss a media inquiry. Include your publication and deadline.', subject: 'Media inquiry', action: 'Email media inquiries' },
] as const;

export default function ContactPage() {
  return <>
    <div className={styles.page}>
      <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="platinum" aria-labelledby="contact-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Contact us</p><h1 id="contact-title">Let's start a conversation.</h1><p className={styles.lead}>Tell us what you want to understand or accomplish. Choose the conversation that fits your needs.</p></div>
          <div className={styles.editorialStatement}><p className={styles.eyebrow}>Direct contact</p><p>Speak with Neptlium by email.</p><a className={styles.textLink} href={`mailto:${SITE.supportEmail}`}><MarketingIcon name="mail" />{SITE.supportEmail}</a></div>
        </div>
      </section>
      <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="contact-solutions">
        <div className={styles.shell}>
          <p className={styles.eyebrow}>How can we help?</p><h2 id="contact-solutions">The right conversation starts here.</h2><p className={styles.sectionLead}>Each link opens a draft in your email application. Review and send it yourself; opening a draft does not deliver an inquiry.</p>
          <nav aria-label="Inquiry topics" className={styles.capabilityGrid}>
            {inquiries.map((topic) => <article className={styles.contactTopic} id={topic.id} key={topic.id}><h3>{topic.title}</h3><p>{topic.description}</p><a className={styles.textLink} href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent(topic.subject)}`}>{topic.action}<MarketingIcon name="forward" /></a></article>)}
          </nav>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="support-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <div><p className={styles.eyebrow}>Existing customers</p><h2 id="support-title">Return to your account.</h2><p className={styles.sectionLead}>Personal and organization access remain separate.</p></div>
          <div className={styles.editorialRows}>
            <article><h3>Neptlium Capital</h3><p>Access your personal Capital account.</p><MarketingLink href={SITE.personalSignInUrl} variant="textLink">Capital sign in <MarketingIcon name="forward" /></MarketingLink></article>
            <article><h3>Neptlium Treasury</h3><p>Access your existing organization workspace.</p><MarketingLink href={SITE.businessAppUrl} variant="textLink">Treasury access <MarketingIcon name="forward" /></MarketingLink></article>
          </div>
        </div>
      </section>
      <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="safe-contact">
        <div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Protect your information</p><h2 id="safe-contact">Keep sensitive information secure.</h2></div><div><p className={styles.lead}>Do not send passwords, private keys, recovery material, identity documents or other sensitive financial or identity information by email.</p><MarketingLink href="/privacy" variant="textLink">Privacy <MarketingIcon name="forward" /></MarketingLink><MarketingLink href="/complaints" variant="textLink">Complaints and support <MarketingIcon name="forward" /></MarketingLink></div></div>
      </section>
    </div>
    <PageContext route="/contact" />
  </>;
}
