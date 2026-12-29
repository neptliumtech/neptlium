import { MarketingLink } from './marketing-link';
import { MarketingIcon } from './marketing-icon';
import { SolutionArt, ArtworkNote, type EditorialArtKind } from './solution-art';
import { CAPITAL_CAPABILITIES, TREASURY_CAPABILITIES } from '@/lib/content/public-architecture';
import styles from '@/app/home-elite.module.css';

const ART: Record<string, EditorialArtKind> = {
  '/investments': 'capital-investments',
  '/portfolio': 'capital-portfolio',
  '/allocation': 'capital-allocation',
  '/intelligence': 'capital-intelligence',
  '/payments': 'treasury-payments',
  '/solutions/treasury-coordination': 'treasury-operations',
  '/solutions/capital-visibility': 'treasury-visibility',
};

export function CapabilityDiscovery({ audience }: { audience: 'capital' | 'treasury' }) {
  const links = audience === 'capital' ? CAPITAL_CAPABILITIES : TREASURY_CAPABILITIES;
  return <div className={`${styles.capitalDiscovery} ${audience === 'treasury' ? styles.treasuryDiscovery : ''}`}>
    {links.map((link) => <article className={`${styles.artSurface} ${styles.artTile}`} key={link.href}>
      <SolutionArt kind={ART[link.href]} tile />
      <div className={styles.capitalDiscoveryCopy}>
        <h3>{link.label}</h3><p>{link.description}</p>
        <MarketingLink variant="textLink" href={link.href}>Explore {link.label.toLowerCase()} <MarketingIcon name="forward" /></MarketingLink>
        <ArtworkNote />
      </div>
    </article>)}
  </div>;
}
