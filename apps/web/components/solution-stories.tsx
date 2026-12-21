import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { PUBLIC_OFFERINGS } from '@/lib/content/public-architecture';
import { SolutionArt, ArtworkNote } from './solution-art';
import styles from '@/app/home-elite.module.css';

/** `headingLevel` follows the surrounding outline: h3 under a section h2, h2 directly under a page h1. */
export function SolutionStories({ headingLevel = 3 }: { headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return <div className={styles.solutionStories}>
    {PUBLIC_OFFERINGS.filter((offering) => offering.classification === 'product').map((offering) => (
      <article className={`${styles.solutionStory} ${styles.artSurface} ${styles.artHero} ${styles.artStory}`} data-sovereign-plane={offering.division === 'Capital' ? 'capital' : 'platinum'} key={offering.href}>
        <SolutionArt kind={offering.division === 'Capital' ? 'capital' : 'treasury'} />
        <div className={styles.storyCopy}>
          <p className={styles.eyebrow}>{offering.audience}</p>
          <Heading>{offering.label}</Heading>
          <p className={styles.lead}>{offering.description}</p>
          <MarketingLink variant="textLink" href={offering.conversion.href}>{offering.conversion.label}<MarketingIcon name="diagonal" /></MarketingLink>
          <ArtworkNote />
        </div>
      </article>
    ))}
    <article className={styles.plannedStory}>
      <div><p className={styles.eyebrow}>Institutional · Planned</p><Heading>Neptlium Institutional</Heading></div>
      <div><p>A developing direction for funds, family offices and asset managers. Discuss your professional financial requirements.</p><MarketingLink variant="textLink" href="/institutional">Explore the direction <MarketingIcon name="diagonal" /></MarketingLink></div>
    </article>
  </div>;
}
