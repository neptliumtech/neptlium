import { MarketingLink } from './marketing-link';
import { MarketingIcon } from './marketing-icon';
import { SolutionArt, ArtworkNote, type EditorialArtKind } from './solution-art';
import styles from '@/app/home-elite.module.css';

export type EditorialAction = { readonly label: string; readonly href: string };
export type EditorialItem = { readonly title: string; readonly body: string; readonly href?: string; readonly link?: string };
type Plane = 'obsidian' | 'capital' | 'institutional' | 'platinum' | 'paper';

type Heading = { readonly eyebrow: string; readonly title: string; readonly lead?: string; readonly tonal?: boolean };
export type EditorialBlock =
  /** Heading beside a column of short editorial rows. */
  | (Heading & { readonly kind: 'rows'; readonly items: readonly EditorialItem[] })
  /** A numbered sequence: a lifecycle, a reading order or how to begin. */
  | (Heading & { readonly kind: 'steps'; readonly items: readonly EditorialItem[] })
  /** Linked destinations, one card per capability or resource. */
  | (Heading & { readonly kind: 'grid'; readonly items: readonly EditorialItem[]; readonly actions?: readonly EditorialAction[] })
  /** One idea stated plainly, optionally on a fixed brand plane. */
  | (Heading & { readonly kind: 'statement'; readonly body: readonly string[]; readonly action?: EditorialAction; readonly plane?: Plane });

type EditorialPageProps = {
  eyebrow: string;
  title: string;
  lead: string;
  primary: EditorialAction;
  secondary?: EditorialAction;
  plane?: Plane;
  art?: EditorialArtKind;
  /** Shown beside the hero copy when no artwork applies. */
  aside?: { label: string; body: string };
  blocks: readonly EditorialBlock[];
  disclosure?: string;
  /** Page-specific semantic sections that use the same editorial composition. */
  children?: React.ReactNode;
};

function ItemLink({ item }: { item: EditorialItem }) {
  if (!item.href) return null;
  return <MarketingLink variant="textLink" href={item.href}>{item.link ?? `Explore ${item.title.toLowerCase()}`}<MarketingIcon name="forward" /></MarketingLink>;
}

function BlockHeading({ block, id }: { block: Heading; id: string }) {
  return <div>
    <p className={styles.eyebrow}>{block.eyebrow}</p>
    <h2 id={id}>{block.title}</h2>
    {block.lead ? <p className={styles.sectionLead}>{block.lead}</p> : null}
  </div>;
}

function Block({ block, id }: { block: EditorialBlock; id: string }) {
  const tone = block.tonal ? ` ${styles.tonal}` : '';
  switch (block.kind) {
    case 'rows':
      return <section className={`${styles.section}${tone}`} aria-labelledby={id}>
        <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
          <BlockHeading block={block} id={id} />
          <div className={styles.editorialRows}>{block.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.body}</p><ItemLink item={item} /></article>)}</div>
        </div>
      </section>;
    case 'steps':
      return <section className={`${styles.section}${tone}`} aria-labelledby={id}>
        <div className={styles.shell}>
          <BlockHeading block={block} id={id} />
          <ol className={styles.steps}>{block.items.map((item, index) => <li key={item.title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span><h3>{item.title}</h3><p>{item.body}</p><ItemLink item={item} /></li>)}</ol>
        </div>
      </section>;
    case 'grid':
      return <section className={`${styles.section}${tone}`} aria-labelledby={id}>
        <div className={styles.shell}>
          <div className={`${styles.split} ${styles.alignEnd}`}>
            <BlockHeading block={block} id={id} />
            {block.actions?.length ? <div className={styles.actions}>{block.actions.map((action, index) => <MarketingLink key={action.href} variant={index === 0 ? 'primary' : 'secondary'} href={action.href}>{action.label}{index === 0 ? <MarketingIcon name="forward" /> : null}</MarketingLink>)}</div> : null}
          </div>
          <div className={styles.capabilityGrid}>{block.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.body}</p><ItemLink item={item} /></article>)}</div>
        </div>
      </section>;
    case 'statement':
      return <section className={`${styles.section}${tone}`} data-sovereign-plane={block.plane} aria-labelledby={id}>
        <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
          <BlockHeading block={block} id={id} />
          <div>{block.body.map((paragraph) => <p className={styles.lead} key={paragraph}>{paragraph}</p>)}{block.action ? <MarketingLink variant="textLink" href={block.action.href}>{block.action.label}<MarketingIcon name="forward" /></MarketingLink> : null}</div>
        </div>
      </section>;
  }
}

/** Shared Sovereign editorial composition for supporting public routes: hero, chapters, disclosure. */
export function EditorialPage({ eyebrow, title, lead, primary, secondary, plane = 'obsidian', art, aside, blocks, disclosure, children }: EditorialPageProps) {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}${art ? ` ${styles.artSurface} ${styles.artHero}` : ''}`} data-sovereign-plane={plane} aria-labelledby="editorial-title">
      {art ? <SolutionArt kind={art} /> : null}
      <div className={`${styles.shell}${art ? '' : ` ${styles.split}`}`}>
        <div className={art ? styles.artHeroCopy : undefined}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1 id="editorial-title">{title}</h1>
          <p className={styles.lead}>{lead}</p>
          <div className={styles.actions}>
            <MarketingLink variant="primary" href={primary.href}>{primary.label}<MarketingIcon name="forward" /></MarketingLink>
            {secondary ? <MarketingLink variant="secondary" href={secondary.href}>{secondary.label}</MarketingLink> : null}
          </div>
          {art ? <ArtworkNote /> : null}
        </div>
        {!art && aside ? <div className={styles.editorialStatement}><p className={styles.eyebrow}>{aside.label}</p><p>{aside.body}</p></div> : null}
      </div>
    </section>
    {blocks.map((block, index) => <Block block={block} id={`editorial-section-${index + 1}`} key={block.title} />)}
    {children}
    {disclosure ? <div className={`${styles.shell} ${styles.disclosure}`}><p>{disclosure}</p></div> : null}
  </div>;
}
