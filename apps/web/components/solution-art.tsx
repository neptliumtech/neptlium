import styles from './sovereign-backdrop.module.css';

export type EditorialArtKind = 'home-architecture' | 'capital' | 'treasury' | 'institutional' | 'company' | 'capital-investments' | 'capital-portfolio' | 'capital-allocation' | 'capital-intelligence' | 'treasury-payments' | 'treasury-operations' | 'treasury-visibility' | 'ai-compute' | 'cloud-software' | 'digital-infrastructure' | 'energy-power' | 'global-innovation';

/** Decorative background for a containing editorial surface, never an image or evidence of a real facility. */
export function SolutionArt({ kind, home = false, tile = false }: { kind: EditorialArtKind; home?: boolean; tile?: boolean }) {
  return <span className={styles.field} data-kind={kind} data-artwork-backdrop="true"
    data-artwork-tile={tile ? 'true' : undefined} data-nxn-backdrop={home ? 'true' : undefined} data-hero-artwork={home ? 'true' : undefined} aria-hidden="true" />;
}

/** Keep the conceptual nature explicit in the genuine foreground reading order. */
export function ArtworkNote({ industry = false }: { industry?: boolean }) {
  return <p className={styles.note} data-artwork-disclosure>{industry ? 'Conceptual industry imagery' : 'Conceptual artwork'}</p>;
}
