import { MarketingLink } from '@/components/marketing-link';
import { MarketingIcon } from '@/components/marketing-icon';
import { SolutionArt } from './solution-art';
import { CapabilityDiscovery } from './capability-discovery';
import styles from '@/app/home-elite.module.css';

import type { ReactNode } from 'react';

type Action = { label: string; href: string };
type JourneyProps = {
  eyebrow: string;
  title: string;
  intro: string;
  art: 'capital' | 'treasury' | 'institutional';
  plane: 'capital' | 'platinum' | 'institutional';
  objectiveTitle: string;
  objectives: readonly { title: string; description: string }[];
  audiences?: readonly { title: string; description: string; considerations: readonly string[] }[];
  steps: readonly { title: string; description: string }[];
  questions: readonly { question: string; answer: string }[];
  availability: string;
  disclosures: readonly Action[];
  action: Action;
  secondary: Action;
  closing: string;
  workshop?: ReactNode;
};

/** Customer-led public journey. No illustration or CTA establishes service availability. */
export function FinancialJourney({ eyebrow, title, intro, art, plane, objectiveTitle, objectives, audiences, steps, questions, availability, disclosures, action, secondary, closing, workshop }: JourneyProps) {
  return <div className={styles.page}>
    <section className={`${styles.section} ${styles.editorialHero}`} data-sovereign-plane={plane} aria-labelledby="journey-title">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>{eyebrow}</p><h1 id="journey-title">{title}</h1><p className={styles.lead}>{intro}</p>
          <div className={styles.actions}><MarketingLink variant="primary" href={action.href}>{action.label}<MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={secondary.href}>{secondary.label}</MarketingLink></div>
        </div>
        <SolutionArt kind={art} priority />
      </div>
    </section>
    <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="journey-objectives">
      <div className={styles.shell}>
        <p className={styles.eyebrow}>Financial objectives</p><h2 id="journey-objectives">{objectiveTitle}</h2>
        <div className={styles.capabilityGrid}>
          {objectives.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p></article>)}
        </div>
      </div>
    </section>
    {art !== 'institutional' && <section className={styles.section} data-sovereign-plane={plane} aria-labelledby="journey-discovery">
      <div className={styles.shell}><p className={styles.eyebrow}>Discover the experience</p><h2 id="journey-discovery">{art === 'capital' ? 'Explore your financial world.' : 'Explore your business finances.'}</h2><CapabilityDiscovery audience={art} /></div>
    </section>}
    {audiences?.length ? <section className={styles.section} aria-labelledby="journey-audiences">
      <div className={styles.shell}>
        <p className={styles.eyebrow}>Professional requirements / Inquiry only</p>
        <h2 id="journey-audiences">Different organizations, different responsibilities.</h2>
        <p className={styles.lead}>Use these questions to prepare a discussion. They describe possible requirements, not available institutional products or services.</p>
        <div className={styles.capabilityGrid}>
          {audiences.map((audience) => <article key={audience.title}>
            <h3>{audience.title}</h3><p>{audience.description}</p>
            <ul className={styles.topicList} aria-label={audience.title + ' discussion topics'}>
              {audience.considerations.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>)}
        </div>
      </div>
    </section> : null}
    {workshop && <section className={styles.section} aria-labelledby="journey-workshop"><div className={styles.shell}><p className={styles.eyebrow}>Illustrative discussion</p><h2 id="journey-workshop">Prepare for a requirements conversation.</h2>{workshop}</div></section>}
    <section className={styles.section} aria-labelledby="journey-steps">
      <div className={styles.shell}><p className={styles.eyebrow}>Your next steps</p><h2 id="journey-steps">A considered way to begin.</h2>
        <ol className={styles.steps}>{steps.map((step, index) => <li key={step.title}><span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span><h3>{step.title}</h3><p>{step.description}</p></li>)}</ol>
      </div>
    </section>
    <section className={`${styles.section} ${styles.tonal}`} aria-labelledby="journey-questions">
      <div className={`${styles.shell} ${styles.split} ${styles.alignStart}`}>
        <div><p className={styles.eyebrow}>Before you begin</p><h2 id="journey-questions">Good questions belong at the beginning.</h2></div>
        <div className={styles.journeyQuestions}>{questions.map(({ question, answer }) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="journey-availability">
      <div className={`${styles.shell} ${styles.split}`}>
        <div><p className={styles.eyebrow}>Availability and responsibility</p><h2 id="journey-availability">Know the conditions before you proceed.</h2></div>
        <div><p className={styles.lead}>{availability}</p><nav aria-label="Relevant terms and disclosures" className={styles.relatedLinks}>{disclosures.map(({ label, href }) => <MarketingLink variant="textLink" href={href} key={href}>{label}<MarketingIcon name="forward" /></MarketingLink>)}</nav></div>
      </div>
    </section>
    <section className={styles.section} data-sovereign-plane="institutional" aria-labelledby="journey-close">
      <div className={`${styles.shell} ${styles.split}`}><div><p className={styles.eyebrow}>Next step</p><h2 id="journey-close">{closing}</h2></div><div className={styles.actions}><MarketingLink variant="primary" href={action.href}>{action.label}<MarketingIcon name="forward" /></MarketingLink><MarketingLink variant="secondary" href={secondary.href}>{secondary.label}</MarketingLink></div></div>
    </section>
  </div>;
}
