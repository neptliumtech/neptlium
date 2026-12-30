'use client';
import { useState } from 'react';
import Link from 'next/link';
import styles from './financial-goals.module.css';
const goals = [
 { label: 'Manage digital assets', title: 'Understand your holdings', body: 'Review asset identity, networks, wallet relationships and valuation risks before moving assets.', href: '/portfolio', action: 'Explore Portfolio', detail: 'Digital asset availability depends on account eligibility and approved infrastructure.' },
 { label: 'Move money', title: 'Understand the payment lifecycle', body: 'Consider recipients, fees, authorization, settlement and reconciliation before preparing a payment.', href: '/payments', action: 'Explore Payments', detail: 'Payment routes and pricing require verified provider availability.' },
 { label: 'Research investments', title: 'Explore before committing capital', body: 'Compare research themes, objectives and risks separately from digital asset holdings.', href: '/investments', action: 'Explore Investments', detail: 'Research is not an offer, recommendation or confirmation of investment access.' },
 { label: 'Operate a business', title: 'Keep financial operations in view', body: 'Explore liquidity, obligations, approvals and financial records within the Business experience.', href: '/business', action: 'Explore Business', detail: 'Business capabilities require appropriate organizational authority and eligibility.' },
] as const;
export function FinancialGoals() {
 const [selected,setSelected] = useState(0);
 const goal = goals[selected];
 return <div className={styles.layout}>
 <div className={styles.choices} role="group" aria-label="Choose a financial objective">
 {goals.map((item,index)=><button key={item.href} type="button" aria-pressed={selected===index} onClick={()=>setSelected(index)}>{item.label}</button>)}
 </div>
 <div className={styles.detail} aria-live="polite"><h3>{goal.title}</h3><p>{goal.body}</p><p className={styles.disclosure}>{goal.detail}</p><Link href={goal.href}>{goal.action}</Link></div>
 </div>;
}
