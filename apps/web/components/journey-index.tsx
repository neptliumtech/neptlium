import styles from '@/app/home-elite.module.css';

/** Local navigation for long public product journeys. No account or financial state. */
export function JourneyIndex({links}: {links: readonly (readonly [string,string])[]}) {
 return <nav className={styles.journeyIndex} aria-label="On this page"><div className={styles.shell}><ul>{links.map(([label,id])=><li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul></div></nav>;
}
