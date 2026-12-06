import Image from 'next/image';
import { notFound } from 'next/navigation';
import { publishedProfiles } from '@/lib/content/leadership';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../../../home-elite.module.css';

type ProfilePageProps = { readonly params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return publishedProfiles.map(({ slug }) => ({ slug })); }
export async function generateMetadata({ params }: ProfilePageProps) {
  const { slug } = await params;
  const profile = publishedProfiles.find(entry => entry.slug === slug);
  if (!profile) notFound();
  return createPageMetadata({ title: `${profile.name} — Neptlium`, description: `${profile.name} · ${profile.title}`, path: `/company/leadership/${slug}` });
}
export default async function ProfilePage({ params }: ProfilePageProps) {
  const { slug } = await params;
  const profile = publishedProfiles.find(entry => entry.slug === slug);
  if (!profile) notFound();
  return <article className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="paper"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Neptlium / {profile.group}</p><h1>{profile.name}</h1><p className={styles.lead}>{profile.title}</p><MarketingLink href="/company/leadership" variant="textLink">Leadership &amp; partnerships <MarketingIcon name="forward" /></MarketingLink></div>{profile.portrait ? <Image className={styles.leadershipPortrait} {...profile.portrait} alt="" sizes="(max-width: 760px) 90vw, 480px" /> : null}</div></section>
    <section className={styles.section}><div className={`${styles.shell} ${styles.split}`}><h2>Biography</h2><div>{profile.biography.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div></div></section>
  </article>;
}
