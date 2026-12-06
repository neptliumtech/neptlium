import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SolutionArt } from './solution-art';
import styles from '@/app/home-elite.module.css';

type JourneyProps = {
  eyebrow: string;
  title: string;
  intro: string;
  art?: 'capital' | 'treasury' | 'institutional';
  plane: 'capital' | 'platinum' | 'institutional';
  objectives: readonly { title: string; description: string; href?: string }[];
  availability: string;
  disclosures: readonly { label: string; href: string }[];
  action: { label: string; href: string };
};

/** Shared solution composition: objective, context, eligibility, next step. */
export function FinancialJourney({ eyebrow, title, intro, art, plane, objectives, availability, disclosures, action }: JourneyProps) {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane={plane} aria-labelledby="journey-title">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>{eyebrow}</p><h1 id="journey-title">{title}</h1><p className={styles.lead}>{intro}</p><MarketingLink variant="primary" href={action.href}>{action.label}<MarketingIcon name="forward" /></MarketingLink></div>
        {art ? <SolutionArt kind={art} priority /> : <div className={styles.editorialStatement}><p className={styles.eyebrow}>Our direction</p><p>{availability}</p></div>}
      </div>
    </section>
    <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="journey-objectives">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Financial objectives</p><h2 id="journey-objectives">Start with what matters.</h2></div>
        <div className={styles.editorialRows}>
          {objectives.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p>{item.href && <MarketingLink variant="textLink" href={item.href}>Explore {item.title.toLowerCase()} <MarketingIcon name="forward" /></MarketingLink>}</article>)}
        </div>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="journey-availability">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Availability and responsibility</p><h2 id="journey-availability">Know the conditions before you proceed.</h2></div>
        <div><p className={styles.lead}>{availability}</p><nav aria-label="Relevant terms and disclosures" className={styles.relatedLinks}>{disclosures.map(({ label, href }) => <MarketingLink variant="textLink" href={href} key={href}>{label}<MarketingIcon name="forward" /></MarketingLink>)}</nav></div>
      </div>
    </section>
  </div>;
}
