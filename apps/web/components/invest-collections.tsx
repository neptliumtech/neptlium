import { SolutionArt, ArtworkNote } from './solution-art';
import Link from 'next/link';
import { COLLECTIONS } from '@/lib/content/invest';
import styles from '@/app/home-elite.module.css';
export function InvestCollections({ compact = false }: { compact?: boolean }) {
  return (
    <div className={styles.collections}>
      {(compact ? COLLECTIONS.slice(0, 3) : COLLECTIONS).map((item, index) => (
        <Link className={`${styles.collection} ${styles.artSurface} ${styles.artTile}`} href={`/investments/${item.slug}`} key={item.slug}>
          <SolutionArt kind={item.slug} tile />
          <div className={styles.collectionBody}>
            <span className={styles.eyebrow}>0{index + 1} / {item.eyebrow}</span>
            <h3>{item.title}</h3>
            <p>{item.summary}</p>
            <ArtworkNote industry />
            <span className={styles.readLink}>
              Explore collection <span aria-hidden="true">→</span>
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
