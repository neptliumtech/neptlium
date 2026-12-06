import Link from 'next/link';
import Image from 'next/image';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import { collaborationAreas, leadershipResponsibilities, publishedProfiles } from '@/lib/content/leadership';
import styles from '../../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Leadership & Partnerships — Neptlium',
  description: 'Explore Neptlium’s leadership responsibilities, governance principles and areas for strategic collaboration.',
  path: '/company/leadership',
});

export default function LeadershipPage() {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="obsidian" aria-labelledby="leadership-title">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Company / Leadership</p><h1 id="leadership-title">Leadership &amp; partnerships</h1><p className={styles.lead}>Corporate direction, financial stewardship and technology come together around a shared responsibility for how Neptlium grows.</p><div className={styles.actions}><MarketingLink href="/contact#partnerships" variant="primary">Discuss a partnership <MarketingIcon name="forward" /></MarketingLink><MarketingLink href="/company" variant="secondary">About Neptlium</MarketingLink></div></div>
        <div className={styles.editorialStatement}><p className={styles.eyebrow}>Our leadership philosophy</p><p>Progress requires clear responsibility, disciplined decisions and a long-term perspective.</p></div>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="responsibilities-title">
      <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
        <div><p className={styles.eyebrow}>Leadership responsibilities</p><h2 id="responsibilities-title">Accountability by design.</h2><p className={styles.sectionLead}>Areas of executive responsibility define the leadership functions required to guide the company. This framework is not a list of confirmed appointments.</p></div>
        <div className={styles.editorialRows}>{leadershipResponsibilities.map(({ title, focus }) => <article key={title}><h3>{title}</h3><p>{focus}</p></article>)}</div>
      </div>
    </section>
    {(['Leadership', 'Strategic partners and advisors'] as const).map(group => {
      const profiles = publishedProfiles.filter(profile => profile.group === group);
      if (!profiles.length) return null;
      return <section className={`${styles.section} ${styles.tonal}`} key={group} aria-label={group}><div className={styles.shell}><h2>{group}</h2><ul className={styles.leadershipProfiles}>{profiles.map(({ slug, name, title, portrait }) => <li key={slug}><Link href={`/company/leadership/${slug}`}>{portrait ? <Image {...portrait} alt="" sizes="(max-width: 760px) 90vw, 360px" /> : null}<h3>{name}</h3><p>{title}</p><span>View profile <MarketingIcon name="forward" /></span></Link></li>)}</ul></div></section>;
    })}
    <section className={styles.section} data-sovereign-plane="platinum" aria-labelledby="governance-title"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Responsible growth</p><h2 id="governance-title">Corporate governance</h2></div><div className={styles.editorialRows}><article><h3>Clear responsibilities</h3><p>Define who is responsible for decisions, authority and oversight.</p></article><article><h3>Documented decisions</h3><p>Maintain the distinction between proposals, approvals and actions.</p></article><article><h3>Disciplined oversight</h3><p>Evaluate risk and obligations alongside commercial objectives.</p><MarketingLink href="/trust" variant="textLink">Trust and responsibility <MarketingIcon name="forward" /></MarketingLink></article></div></div></section>
    <section className={styles.section} aria-labelledby="partnerships-title"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Strategic collaboration</p><h2 id="partnerships-title">Build meaningful relationships.</h2><p className={styles.lead}>We welcome conversations with organizations and professionals across these areas of interest.</p><p>Areas of interest do not represent current partner relationships or endorsements.</p></div><ul className={styles.collaborationAreas}>{collaborationAreas.map(area => <li key={area}>{area}</li>)}</ul></div></section>
    <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="leadership-contact"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Next steps</p><h2 id="leadership-contact">Start a dialogue.</h2></div><div><p className={styles.lead}>Speak with Neptlium about strategic collaboration, advisory inquiries or company information.</p><MarketingLink href="/contact#partnerships" variant="primary">Contact Neptlium <MarketingIcon name="forward" /></MarketingLink></div></div></section>
  </div>;
}
