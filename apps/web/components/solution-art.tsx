import Image from 'next/image';
import styles from '@/app/home-elite.module.css';

export type EditorialArtKind = 'capital' | 'treasury' | 'institutional' | 'company' | 'capital-investments' | 'capital-portfolio' | 'capital-allocation' | 'capital-intelligence' | 'treasury-payments' | 'treasury-operations' | 'treasury-visibility';

/** Conceptual editorial imagery; never evidence of a facility, product or performance. */
export function SolutionArt({ kind, priority = false, wide = false, compact = false }: { kind: EditorialArtKind; priority?: boolean; wide?: boolean; compact?: boolean }) {
  const path = `/marketing/sovereign/${kind}`;
  return (
    <figure className={`${styles.solutionArt}${wide ? ` ${styles.wideArt}` : ''}`} data-kind={kind}>
      <picture>
        <source type="image/webp" srcSet={`${path}-640.webp 640w, ${path}-1280.webp 1280w`} sizes={compact ? '(max-width: 520px) 100vw, (max-width: 1080px) 50vw, 25vw' : wide ? '(max-width: 760px) 100vw, 1200px' : '(max-width: 760px) 100vw, 50vw'} />
        <Image src={`${path}-1280.webp`} width={1280} height={853} alt="" loading={priority ? 'eager' : 'lazy'} decoding="async" unoptimized />
      </picture>
      <figcaption>Conceptual artwork</figcaption>
    </figure>
  );
}
