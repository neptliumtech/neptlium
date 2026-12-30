import Image from 'next/image';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Brand assets — Neptlium',
  description: 'Neptlium identity reference, Keystone website candidate and established NXN distribution artwork.',
  path: '/company/brand',
  index: false,
});

const groups = [
  { title: 'Primary lockups', detail: 'The emblem and custom uppercase wordmark, together.', assets: [
    ['neptlium-lockup-horizontal-light', 'Horizontal / light background', 'paper'],
    ['neptlium-lockup-horizontal-dark', 'Horizontal / dark background', 'obsidian'],
    ['neptlium-lockup-stacked-light', 'Stacked / light background', 'paper'],
    ['neptlium-lockup-stacked-dark', 'Stacked / dark background', 'obsidian'],
  ] },
  { title: 'Standalone emblem', detail: 'Use where the Neptlium identity is already established or space is limited.', assets: [
    ['neptlium-mark-teal', 'Deep Teal', 'paper'],
    ['neptlium-mark-platinum', 'Brushed Platinum', 'obsidian'],
    ['neptlium-mark-obsidian', 'Obsidian', 'paper'],
    ['neptlium-mark-white', 'Pure White', 'obsidian'],
  ] },
  { title: 'Monochrome and wordmark', detail: 'For documents, print and single-colour environments.', assets: [
    ['neptlium-lockup-horizontal-mono-dark', 'Horizontal / Obsidian', 'paper'],
    ['neptlium-lockup-horizontal-mono-light', 'Horizontal / White', 'obsidian'],
    ['neptlium-lockup-stacked-mono-dark', 'Stacked / Obsidian', 'paper'],
    ['neptlium-lockup-stacked-mono-light', 'Stacked / White', 'obsidian'],
    ['neptlium-wordmark', 'Wordmark / Obsidian', 'paper'],
    ['neptlium-wordmark-white', 'Wordmark / White', 'obsidian'],
  ] },
  { title: 'App icons', detail: 'The primary app icon and an alternative for brand communications.', assets: [
    ['neptlium-app-icon', 'Primary / Obsidian and Platinum', 'paper'],
    ['neptlium-app-icon-teal', 'Alternative / Deep Teal and White', 'paper'],
  ] },
] as const;

const palette = [
  ['Obsidian', '#101214', 'obsidian'],
  ['Pure White', '#FFFFFF', 'paper'],
  ['Brushed Platinum', '#BFC5CB', 'platinum'],
  ['Deep Teal', '#005C57', 'capital'],
] as const;

export default function BrandAssetsPage() {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane="obsidian" aria-labelledby="brand-title">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Company / Brand assets</p><h1 id="brand-title">The Neptlium identity.</h1><p className={styles.lead}>The website candidate and established NXN distribution artwork are identified separately below. Candidate artwork is for evaluation; it does not replace the released asset set.</p><div className={styles.actions}><MarketingLink variant="primary" href="#lockups">Explore assets <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/press">Media inquiries</MarketingLink></div></div>
        <div className={styles.brandHeroPreview}><Image src="/brand/keystone-candidate/horizontal-dark.svg" alt="Neptlium Keystone website candidate lockup" width={762} height={120} unoptimized priority /></div>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="keystone-reference-title">
      <div className={styles.shell}><p className={styles.eyebrow}>Website candidate / evaluation only</p><h2 id="keystone-reference-title">Original Keystone reference.</h2><p className={styles.sectionLead}>These source-derived vector files match the candidate geometry used by the website on this review branch. Optical, raster, trademark and independent release certification remain outstanding. Existing NXN downloads below remain unchanged.</p><div className={styles.brandAssetGrid}>{([['horizontal-light','Horizontal / light','paper',254,40],['horizontal-dark','Horizontal / dark','obsidian',254,40],['stacked-light','Stacked / light','paper',180,86],['stacked-dark','Stacked / dark','obsidian',180,86],['app-icon','Icon reference','paper',64,64]] as const).map(([id,label,plane,width,height]) => <article className={styles.brandAsset} key={id}><div className={styles.brandAssetPreview} data-sovereign-plane={plane}><Image src={`/brand/keystone-candidate/${id}.svg`} alt={label+' candidate'} width={width} height={height} unoptimized /></div><div className={styles.brandAssetBody}><h3>{label}</h3><div className={styles.brandDownloads}><a href={`/brand/keystone-candidate/${id}.svg`} download aria-label={`Download Keystone candidate ${label} SVG`}>Candidate SVG <MarketingIcon name="forward" /></a></div></div></article>)}</div></div>
    </section>
    <section className={styles.section} aria-labelledby="palette-title">
      <div className={styles.shell}><p className={styles.eyebrow}>Sovereign chromatic architecture</p><h2 id="palette-title">Established NXN distribution palette.</h2><p className={styles.sectionLead}>The following colours apply to established NXN downloads. Keep the emblem solid and use contrast, not effects, to create recognition.</p><div className={styles.brandPalette}>{palette.map(([name, hex, plane]) => <div className={styles.brandSwatch} data-sovereign-plane={plane} key={name}><div className={styles.brandSwatchColor} style={{ backgroundColor: hex }} aria-hidden="true" /><strong>{name}</strong><code>{hex}</code></div>)}</div></div>
    </section>
    {groups.map((group, idx) => <section id={idx === 0 ? 'lockups' : undefined} className={`${styles.section} ${idx % 2 === 0 ? styles.tonal : ''}`} aria-labelledby={`assets-${idx}`} key={group.title}>
      <div className={styles.shell}><p className={styles.eyebrow}>Established NXN distribution</p><h2 id={`assets-${idx}`}>{group.title}</h2><p className={styles.sectionLead}>{group.detail}</p><div className={styles.brandAssetGrid}>{group.assets.map(([id, label, plane]) => <article className={styles.brandAsset} key={id}>
        <div className={styles.brandAssetPreview} data-sovereign-plane={plane}><Image src={`/brand/${id}.svg`} alt={label} width={320} height={140} unoptimized /></div>
        <div className={styles.brandAssetBody}><h3>{label}</h3><div className={styles.brandDownloads}><a href={`/brand/${id}.svg`} download aria-label={`Download ${label} SVG`}>SVG <MarketingIcon name="forward" /></a><a href={`/brand/${id}.png`} download aria-label={`Download ${label} PNG`}>PNG <MarketingIcon name="forward" /></a></div></div>
      </article>)}</div></div>
    </section>)}
    <section className={styles.section} data-sovereign-plane="platinum" aria-labelledby="icons-title"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Digital distribution</p><h2 id="icons-title">Icons at every scale.</h2><p className={styles.sectionLead}>These are the established NXN icon exports, not certified Keystone replacements.</p></div><div className={styles.iconDownloads}>{[16,32,64,128,180,192,512].map(size => <a key={size} href={`/brand/neptlium-icon-${size}.png`} download><Image src={`/brand/neptlium-icon-${size}.png`} alt="" width={Math.min(size,48)} height={Math.min(size,48)} unoptimized /><span>{size} × {size} PNG</span><MarketingIcon name="forward" /></a>)}</div></div></section>
    <section className={styles.section} aria-labelledby="use-title"><div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Usage standards</p><h2 id="use-title">Preserve the identity.</h2></div><div className={styles.editorialRows}><article><h3>Clear space and legibility</h3><p>Keep at least one-quarter of the emblem height clear around the lockup. Use the standalone icon below 120 CSS pixels of horizontal lockup width. Use SVG for scalable digital artwork and PNG for raster-only applications.</p></article><article><h3>Do not alter the mark</h3><p>Maintain the inclination, silhouette, proportions and custom lettering. Avoid stretching, outlines, gradients, shadows, competing backgrounds or unauthorized co-branding.</p></article><article><h3>Appropriate use</h3><p>Assets are for accurate identification of Neptlium. Do not imply affiliation, endorsement or a partnership without permission. Contact Neptlium for other uses.</p><MarketingLink variant="textLink" href="/contact">Contact Neptlium <MarketingIcon name="forward" /></MarketingLink></article></div></div></section>
  </div>;
}
