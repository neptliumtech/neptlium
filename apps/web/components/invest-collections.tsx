'use client';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { COLLECTIONS } from '@/lib/content/invest';
import styles from '@/app/home-elite.module.css';
export function InvestCollections({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState('');
  const items = compact ? COLLECTIONS.slice(0, 3) : COLLECTIONS.filter(item => `${item.title} ${item.eyebrow} ${item.summary}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (<>
    {!compact && <div className={styles.actions}><label>Search research themes <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label><span role="status">{items.length} collections</span></div>}
    <div className={styles.collections}>
      {items.map((item) => (
        <Link className={styles.collection} href={`/investments/${item.slug}`} key={item.slug}>
          <div className={styles.collectionImage}>
            <picture>
              <source type="image/webp" srcSet={`${item.image.replace("-1280.webp", "-640.webp")} 640w, ${item.image} 1280w`} sizes="(max-width: 760px) 100vw, (max-width: 1080px) 50vw, 33vw" />
            <Image
              src={item.image}
              alt={item.alt}
              fill
              unoptimized
            />
            </picture>
          </div>
          <div className={styles.collectionBody}>
            <span className={styles.eyebrow}>0{COLLECTIONS.indexOf(item) + 1} / {item.eyebrow}</span>
            <h3>{item.title}</h3>
            <p>{item.summary}</p>
            <span className={styles.readLink}>
              Explore collection <span aria-hidden="true">→</span>
            </span>
          </div>
        </Link>
      ))}
    </div>
    {items.length === 0 && <p>No matching research themes. Try another search.</p>}
    </>
  );
}
