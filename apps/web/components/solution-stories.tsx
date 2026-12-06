import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { PUBLIC_OFFERINGS } from '@/lib/content/public-architecture';
import { SolutionArt } from './solution-art';
import styles from '@/app/home-elite.module.css';

export function SolutionStories() {
  return <div className={styles.solutionStories}>
    {PUBLIC_OFFERINGS.filter((offering) => offering.classification === 'product').map((offering) => (
      <article className={styles.solutionStory} key={offering.href}>
        <SolutionArt kind={offering.division === 'Capital' ? 'capital' : 'treasury'} />
        <div className={styles.storyCopy}>
          <p className={styles.eyebrow}>{offering.audience}</p>
          <h3>{offering.label}</h3>
          <p className={styles.lead}>{offering.description}</p>
          <MarketingLink variant="textLink" href={offering.conversion.href}>{offering.conversion.label}<MarketingIcon name="diagonal" /></MarketingLink>
        </div>
      </article>
    ))}
    <article className={styles.plannedStory}>
      <div><p className={styles.eyebrow}>Institutional · Planned</p><h3>Neptlium Institutional</h3></div>
      <div><p>A developing direction for funds, family offices and asset managers. Discuss your professional financial requirements.</p><MarketingLink variant="textLink" href="/institutional">Explore the direction <MarketingIcon name="diagonal" /></MarketingLink></div>
    </article>
  </div>;
}
