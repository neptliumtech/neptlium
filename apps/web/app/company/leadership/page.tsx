import { CapitalRails } from '@neptlium/ui';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { createPageMetadata } from '@/lib/seo';
import {
  collaborationAreas,
  leadershipResponsibilities,
  publishedProfiles,
} from '@/lib/content/leadership';
import Image from 'next/image';
import styles from './leadership.module.css';

export const metadata = createPageMetadata({
  title: 'Leadership & Partnerships — Neptlium',
  description:
    'Explore Neptlium’s leadership responsibilities, governance principles and areas for strategic collaboration.',
  path: '/company/leadership',
});

export default function LeadershipPage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="leadership-title">
        <CapitalRails variant="evidence" decorative className={styles.rails} />
        <div className={styles.shell}>
          <Link className={styles.link} href="/company">
            Company
          </Link>
          <h1 id="leadership-title">Leadership &amp; partnerships</h1>
          <p className={styles.lead}>
            Corporate strategy, financial stewardship and technology come together around a shared
            responsibility for how Neptlium grows.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="responsibilities-title">
        <div className={styles.shell}>
          <h2 id="responsibilities-title">Executive responsibilities</h2>
          <dl className={styles.rows}>
            {leadershipResponsibilities.map(({ title, focus }) => (
              <div className={styles.row} key={title}>
                <dt>{title}</dt>
                <dd>{focus}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {(['Leadership', 'Strategic partners and advisors'] as const).map((group) => {
        const profiles = publishedProfiles.filter((profile) => profile.group === group);
        if (!profiles.length) return null;

        return (
          <section className={styles.section} key={group} aria-label={group}>
            <div className={styles.shell}>
              <h2>{group}</h2>
              <ul className={styles.profiles}>
                {profiles.map(({ slug, name, title, portrait }) => (
                  <li key={slug}>
                    <Link className={styles.profile} href={`/company/leadership/${slug}`}>
                      {portrait && (
                        <Image
                          {...portrait}
                          alt=""
                          sizes="(max-width: 640px) 90vw, (max-width: 900px) 43vw, 360px"
                        />
                      )}
                      <strong>{name}</strong>
                      <span>{title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <section className={styles.section} aria-labelledby="governance-title">
        <div className={`${styles.shell} ${styles.split}`}>
          <h2 id="governance-title">Corporate governance</h2>
          <p>
            Clear responsibilities, documented decisions and disciplined oversight guide our
            approach to corporate governance and institutional agreements.
          </p>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.collaboration}`}
        aria-labelledby="partnerships-title"
      >
        <div className={`${styles.shell} ${styles.split}`}>
          <h2 id="partnerships-title">Strategic collaboration</h2>
          <div>
            <p>We welcome partnership and advisory conversations in the following areas.</p>
            <ul className={styles.areas}>
              {collaborationAreas.map((area) => (
                <li key={area}>{area}</li>
              ))}
            </ul>
            <Link className={styles.link} href="/contact">
              Discuss a partnership <ArrowRight aria-hidden="true" size={18} />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
