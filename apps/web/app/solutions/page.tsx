import { PageContext } from '@/components/page-context';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { COMMERCIAL_SOLUTIONS } from '@/lib/content/public-architecture';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({ title: 'Financial technology solutions | Neptlium', description: 'Explore seven financial technology solution divisions for individuals, businesses and institutions.', path: '/solutions' });

const solutionDetails = [
  { id:'capital-visibility', title:'Capital visibility', question:'Visibility is useful only when the state behind the number remains legible.', body:'Capital can appear fragmented across positions, accounts, liquidity views and movement records. Aggregating those numbers is not enough if provenance and operating meaning disappear in the process. Neptlium is designed to connect portfolio composition, account context, liquidity and movement while preserving whether information is available, provider-reported, internally canonical, derived or modeled.', boundary:'A visible value is not automatically an authoritative balance, available liquidity or permission to act. Reconciliation and consequential state depend on the evidence and systems that actually support them.', links:[['Portfolio','/portfolio'],['Capital','/capital']] },
  { id:'treasury-coordination', title:'Treasury coordination', question:'Liquidity should be read against obligations, timing and portfolio activity.', body:'An isolated cash view cannot explain why capital is held, what funding requirements are approaching, or how allocation intent changes future liquidity needs. Neptlium brings treasury context into the wider capital picture so reserves, movement, operating liquidity and readiness can be reviewed together.', boundary:'Understanding treasury state is distinct from managing cash or executing a treasury action. Timing, source, provider state, permissions and authorization remain explicit dependencies.', links:[['Treasury','/treasury'],['Capital','/capital']] },
] as const;

function SolutionsPageContent(){return <div className="architecture-page solutions-hub">
<section className="architecture-hero"><div className="web-shell architecture-hero-grid"><div><p className="web-eyebrow on-light">Solutions</p><h1>Financial solutions for a connected world.</h1></div><div className="architecture-lead"><p>Explore payments, treasury, financial operations, investment research and institutional infrastructure around your operating needs.</p><p>Discuss your requirements with Neptlium. Specific services depend on eligibility, supported infrastructure and product availability.</p></div></div></section>
<section className="architecture-section architecture-compact" aria-label="Solution index"><div className="web-shell solution-index">{COMMERCIAL_SOLUTIONS.map((s,i)=><Link href={s.href} key={s.href}><span>{String(i+1).padStart(2,'0')}</span><strong>{s.label}</strong><p>{s.description}</p><ArrowRight aria-hidden="true" /></Link>)}</div></section>
<section className="architecture-section solutions-detail" aria-labelledby="solutions-title"><div className="web-shell"><div className="architecture-section-heading"><p className="web-eyebrow on-light">Operating needs</p><h2 id="solutions-title">The operating principles behind our solutions.</h2></div><div className="solution-essays">{solutionDetails.map((s,i)=><article id={s.id} key={s.id}><span>{String(i+1).padStart(2,'0')}</span><div><p className="solution-label">{s.title}</p><h3>{s.question}</h3><p>{s.body}</p><p><strong>Boundary.</strong> {s.boundary}</p><div className="inline-links">{s.links.map(([label,href])=><Link href={href} key={href}>{label} <ArrowRight aria-hidden="true" /></Link>)}</div></div></article>)}</div></div></section>
<section className="architecture-cta architecture-dark"><div className="web-shell architecture-cta-inner"><div><p className="web-eyebrow">System view</p><h2>Discuss the financial requirements of your organization.</h2></div><Link className="web-button secondary" href="/contact">Contact sales <ArrowRight aria-hidden="true" /></Link></div></section>
</div>}

export default function SolutionsPage() {
  return <><SolutionsPageContent /><PageContext route="/solutions" /></>;
}
