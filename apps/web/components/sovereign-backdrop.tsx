import Image from 'next/image';
import { SovereignFilm } from './sovereign-film';
import styles from './sovereign-backdrop.module.css';

const artwork = '/marketing/sovereign/home-architecture';

/** Original NXN-inspired architectural composition, not a second brand mark. */
export function SovereignBackdrop() {
  return (
    <>
    <div className={styles.field} data-nxn-backdrop data-hero-artwork aria-hidden="true">
      <picture className={styles.art}>
        <source media="(max-width: 760px)" srcSet={`${artwork}-640.webp`} type="image/webp" />
        <Image src={`${artwork}-1280.webp`} alt="" fill sizes="100vw" loading="eager" fetchPriority="high" decoding="async" unoptimized />
      </picture>
      <div className={styles.depth} data-cinematic-depth />
      <div className={styles.atmosphere} data-cinematic-atmosphere />
    </div>
    {process.env.NEXT_PUBLIC_NEPTLIUM_FILM === 'candidate' && <SovereignFilm />}
    </>
  );
}
