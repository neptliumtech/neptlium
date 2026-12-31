'use client';
import { useState } from 'react';
import Link from 'next/link';
import { COLLECTIONS } from '@/lib/content/invest';
import styles from './research-review.module.css';

export function ResearchComparison() {
  const [left, setLeft] = useState<string>(COLLECTIONS[0].slug);
  const [right, setRight] = useState<string>(COLLECTIONS[1].slug);
  const a = COLLECTIONS.find(item => item.slug === left) ?? COLLECTIONS[0];
  const b = COLLECTIONS.find(item => item.slug === right) ?? COLLECTIONS[1];
  return <section className={styles.section} aria-labelledby="research-comparison-title">
    <div className={styles.comparisonShell}>
      <p className={styles.eyebrow}>Research comparison / Educational only</p>
      <h2 id="research-comparison-title">Compare the questions, not promised returns.</h2>
      <p>Review two different research themes using the same dimensions. These are editorial collections, not securities, recommendations or available investments.</p>
      <div className={styles.comparisonGrid}>
        {([{ label: 'First research theme', item: a, other: right, change: setLeft }, { label: 'Second research theme', item: b, other: left, change: setRight }]).map(({ label, item, other, change }) => <article className={styles.panel} key={label}>
          <label htmlFor={label === 'First research theme' ? 'compare-first' : 'compare-second'}>{label}</label>
          <select id={label === 'First research theme' ? 'compare-first' : 'compare-second'} value={item.slug} onChange={event => change(event.target.value)}>
            {COLLECTIONS.map(theme => <option key={theme.slug} value={theme.slug} disabled={theme.slug === other}>{theme.title}</option>)}
          </select>
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
          <h4>Topics</h4><ul>{item.topics.map(topic => <li key={topic}>{topic}</li>)}</ul>
          <h4>Research questions</h4><ol>{item.questions.map(question => <li key={question}>{question}</li>)}</ol>
          <p className={styles.risk}><strong>Risk context:</strong> {item.risks}</p>
          <Link href={`/investments/${item.slug}`}>Read {item.title} collection</Link>
        </article>)}
      </div>
      <p className={styles.note}>No scores, market data, performance forecasts or suitability assessments are generated. Selections are local to this page.</p>
    </div>
  </section>;
}
