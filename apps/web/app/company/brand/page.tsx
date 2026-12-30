import Image from 'next/image';
import { isSovereignFlow } from '@/lib/brand-identity';
import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { createPageMetadata } from '@/lib/seo';
import styles from '../../home-elite.module.css';

export const metadata = createPageMetadata({
  title: 'Brand assets — Neptlium',
  description: 'Sovereign Flow evaluation artwork, Keystone reference and established NXN distribution assets.',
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
        <div><p className={styles.eyebrow}>Company / Brand assets</p><h1 id="brand-title">The Neptlium identity.</h1><p className={styles.lead}>Original Keystone and Sovereign Flow are separate evaluation candidates. Established NXN distribution artwork remains available below. Candidate artwork is for evaluation; it does not replace the released asset set.</p><div className={styles.actions}><MarketingLink variant="primary" href={isSovereignFlow ? "#sovereign-flow" : "#keystone-reference"}>Explore assets <MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href="/press">Media inquiries</MarketingLink></div></div>
        <div className={styles.brandHeroPreview}><Image src={isSovereignFlow ? "/brand/sovereign-flow-candidate/horizontal-dark.svg" : "/brand/keystone-candidate/horizontal-dark.svg"} alt="Neptlium website identity candidate lockup" width={isSovereignFlow ? 798 : 762} height={isSovereignFlow ? 165 : 120} unoptimized priority /></div>
      </div>
    </section>
    <section id="sovereign-flow" className={styles.section} aria-labelledby="flow-title">
      <div className={styles.shell}><p className={styles.eyebrow}>Alternative design candidate / evaluation only</p><h2 id="flow-title">Sovereign Flow.</h2><p className={styles.sectionLead}>A unified ascending emblem and custom mixed-case institutional wordmark. Use these evaluation vectors on their designated backgrounds. Native raster, optical and independent release certification remain outstanding.</p>
      <div className={styles.brandAssetGrid}>{([['horizontal-light','Horizontal / light','paper',266,55],['horizontal-dark','Horizontal / dark','obsidian',266,55],['mark-light','Emblem / light','paper',96,100],['mark-dark','Emblem / dark','obsidian',96,100],['wordmark-light','Wordmark / light','paper',200,42],['wordmark-dark','Wordmark / dark','obsidian',200,42],['mark-mono-light','Monochrome / light','paper',96,100],['mark-mono-dark','Monochrome / dark','obsidian',96,100],['app-icon','App icon','paper',120,120],['favicon','Browser icon','paper',120,120]] as const).map(([id,label,plane,width,height]) => <article className={styles.brandAsset} key={id}><div className={styles.brandAssetPreview} data-sovereign-plane={plane}><Image src={`/brand/sovereign-flow-candidate/${id}.svg`} alt={label+' Sovereign Flow candidate'} width={width} height={height} unoptimized /></div><div className={styles.brandAssetBody}><h3>{label}</h3><div className={styles.brandDownloads}><a href={`/brand/sovereign-flow-candidate/${id}.svg`} download aria-label={`Download Sovereign Flow candidate ${label} SVG`}>Candidate SVG <MarketingIcon name="forward" /></a></div></div></article>)}</div>
      <h3>Sovereign Mineral palette</h3><div className={styles.brandPalette}>{([['Near Black','#101214','obsidian'],['Petroleum','#152B32','capital'],['Platinum','#BFC5CB','platinum'],['Pure White','#FFFFFF','paper'],['Titanium','#788489','paper'],['Mineral Sage','#829A96','paper']] as const).map(([name,hex,plane])=><div className={styles.brandSwatch} data-sovereign-plane={plane} key={name}><div className={styles.brandSwatchColor} style={{backgroundColor:hex}} aria-hidden="true"/><strong>{name}</strong><code>{hex}</code></div>)}</div><p className={styles.sectionLead}>Colour is primary; monochrome is reserved for single-colour applications. Preserve the outlined lettering, silhouette and proportions. Do not apply gradients or shadows.</p></div>
    </section>
    <section id="keystone-reference" className={styles.section} aria-labelledby="keystone-reference-title">
      <div className={styles.shell}><p className={styles.eyebrow}>Website candidate / evaluation only</p><h2 id="keystone-reference-title">Original Keystone reference.</h2><p className={styles.sectionLead}>These 15 source-derived vectors preserve the Original Keystone candidate geometry and include primary, monochrome, wordmark and icon variants. Optical, raster, trademark and independent release certification remain outstanding. Existing NXN downloads below remain unchanged.</p><div className={styles.brandAssetGrid}>{([["horizontal-light","Horizontal / light","paper",254,40],["horizontal-dark","Horizontal / dark","obsidian",254,40],["stacked-light","Stacked / light","paper",180,86],["stacked-dark","Stacked / dark","obsidian",180,86],["app-icon","Icon reference","paper",64,64],["horizontal-mono-dark","Horizontal / monochrome dark","paper",254,40],["horizontal-mono-light","Horizontal / monochrome light","obsidian",254,40],["stacked-mono-dark","Stacked / monochrome dark","paper",180,86],["stacked-mono-light","Stacked / monochrome light","obsidian",180,86],["mark-ink","Emblem / ink","paper",64,38],["mark-petroleum","Emblem / petroleum","paper",64,38],["mark-platinum","Emblem / platinum","obsidian",64,38],["mark-white","Emblem / white","obsidian",64,38],["wordmark","Wordmark / ink","paper",170,16],["wordmark-white","Wordmark / white","obsidian",170,16]] as const).map(([id,label,plane,width,height]) => <article className={styles.brandAsset} key={id}><div className={styles.brandAssetPreview} data-sovereign-plane={plane}><Image src={`/brand/keystone-candidate/${id}.svg`} alt={label+' candidate'} width={width} height={height} unoptimized /></div><div className={styles.brandAssetBody}><h3>{label}</h3><div className={styles.brandDownloads}><a href={`/brand/keystone-candidate/${id}.svg`} download aria-label={`Download Keystone candidate ${label} SVG`}>Candidate SVG <MarketingIcon name="forward" /></a></div></div></article>)}</div></div>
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
