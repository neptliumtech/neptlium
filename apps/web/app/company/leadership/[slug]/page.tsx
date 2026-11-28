import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { publishedProfiles } from '@/lib/content/leadership';
import { createPageMetadata } from '@/lib/seo';
import styles from '../leadership.module.css';

type ProfilePageProps = { readonly params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return publishedProfiles.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: ProfilePageProps) {
  const { slug } = await params;
  const profile = publishedProfiles.find((entry) => entry.slug === slug);
  if (!profile) notFound();
  return createPageMetadata({
    title: `${profile.name} — Neptlium`,
    description: `${profile.name} · ${profile.title}`,
    path: `/company/leadership/${slug}`,
  });
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { slug } = await params;
  const profile = publishedProfiles.find((entry) => entry.slug === slug);
  if (!profile) notFound();

  return (
    <article className={styles.page}>
      <div className={`${styles.hero} ${styles.section}`}>
        <div className={`${styles.shell} ${styles.split}`}>
          <div>
            <Link className={styles.link} href="/company/leadership">
              Leadership &amp; partnerships
            </Link>
            <h1>{profile.name}</h1>
            <p className={styles.lead}>{profile.title}</p>
          </div>
          {profile.portrait && (
            <Image
              className={styles.portrait}
              {...profile.portrait}
              alt=""
              sizes="(max-width: 760px) 90vw, 480px"
            />
          )}
        </div>
      </div>
      <div className={styles.section}>
        <div className={`${styles.shell} ${styles.biography}`}>
          <h2>Biography</h2>
          {profile.biography.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </div>
    </article>
  );
}
