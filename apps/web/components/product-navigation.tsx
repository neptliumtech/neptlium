import Link from 'next/link';
import styles from './product-navigation.module.css';
const groups = [
 {label:'Personal',links:[['Personal','/personal'],['Portfolio','/portfolio'],['Investments','/investments']]},
 {label:'Business',links:[['Business','/business'],['Payments','/payments'],['Treasury','/treasury']]},
] as const;
export function ProductNavigation({route}:{route:string}) {
 return <nav aria-label="Product navigation" className={styles.navigation}>{groups.map(group=><div key={group.label} className={styles.group}><span className={styles.label}>{group.label}</span><ul>{group.links.map(([label,href])=><li key={href}><Link href={href} aria-current={route===href?'page':undefined}>{label}</Link></li>)}</ul></div>)}</nav>;
}
