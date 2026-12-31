import { FinancialExperience } from './financial-experience';
import styles from '@/app/home-elite.module.css';

export function ProductExperienceSection({ mode }: { mode: 'portfolio' | 'payments' | 'treasury' }) {
 return <section id="product-example" className={styles.section} aria-label="Interactive product demonstration"><div className={styles.shell}>
 <h2>Explore a financial example.</h2><FinancialExperience initialMode={mode} />
 </div></section>;
}
