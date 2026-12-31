'use client';
import { useState } from 'react';
import Link from 'next/link';
import { COLLECTIONS } from '@/lib/content/invest';
import styles from './research-review.module.css';

export function ResearchReview() {
  const [slug, setSlug] = useState<string>(COLLECTIONS[0].slug);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const theme = COLLECTIONS.find(item => item.slug === slug) ?? COLLECTIONS[0];
  const count = theme.questions.filter((_, i) => reviewed.includes(`${theme.slug}:${i}`)).length;
  function toggle(key: string, checked: boolean) {
    setReviewed(previous => checked ? [...previous.filter(item => item !== key), key] : previous.filter(item => item !== key));
  }
  return (
    <section className={styles.section} aria-labelledby="research-review-title">
      <div className={styles.shell}>
        <div>
          <p className={styles.eyebrow}>Research workshop / Educational only</p>
          <h2 id="research-review-title">Build a habit of asking better questions.</h2>
          <p>Choose a theme, explore its research questions and mark the topics you have considered. Checking a question is not evidence of suitability, readiness or a recommendation.</p>
          <Link href="/learn#investing">Learn how to review an investment idea →</Link>
        </div>
        <div className={styles.panel}>
          <label htmlFor="research-review-theme">Research theme</label>
          <select id="research-review-theme" value={slug} onChange={event => setSlug(event.target.value)}>
            {COLLECTIONS.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
          </select>
          <p>{theme.summary}</p>
          <fieldset>
            <legend>Questions to consider</legend>
            {theme.questions.map((question, i) => {
              const key = `${theme.slug}:${i}`;
              return <label className={styles.check} key={key}><input type="checkbox" checked={reviewed.includes(key)} onChange={event => toggle(key, event.target.checked)} /><span>{question}</span></label>;
            })}
          </fieldset>
          <p role="status" className={styles.progress}>{count} of {theme.questions.length} questions marked as considered.</p>
          <p className={styles.risk}><strong>Risk context:</strong> {theme.risks}</p>
          <div className={styles.actions}><Link href={`/investments/${theme.slug}`}>Read collection →</Link><button type="button" onClick={() => setReviewed(previous => previous.filter(key => !key.startsWith(theme.slug + ':')))}>Clear this theme</button></div>
          <p className={styles.note}>Session-only educational checklist. Nothing is submitted, saved to an account or used to assess eligibility.</p>
        </div>
      </div>
    </section>
  );
}
