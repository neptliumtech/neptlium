import Link from 'next/link';
import { SITE } from '@/lib/content/site';
import { PageContext } from '@/components/page-context';
import { createPageMetadata } from '@/lib/seo';

export const metadata = createPageMetadata({
  title: 'Neptlium Infrastructure',
  description: 'Pay, API and developer infrastructure for building with Neptlium.',
  path: '/infrastructure',
});

const capabilities = [
  ['Pay', 'Explore the payment surface. Specific payment functionality depends on supported infrastructure and availability.', SITE.payUrl, 'Explore Pay'],
  ['API', 'Server-side contracts for identity, authorized operations and financial state. Discuss integration requirements before building.', SITE.docsUrl, 'Read API documentation'],
  ['Docs', 'Developer guidance, capability boundaries and integration contracts.', SITE.docsUrl, 'Open documentation'],
] as const;

function InfrastructurePageContent() {
  return <div className="family-page">
    <div className="family-shell">
      <section className="family-hero" aria-labelledby="infrastructure-title">
        <div><p className="family-label">Infrastructure</p><h1 className="np-hero" id="infrastructure-title">Build on Neptlium.</h1></div>
        <div className="family-hero-copy"><p>Neptlium Infrastructure brings payment surfaces, APIs and developer documentation into one technical environment without moving financial authority into public clients.</p><div className="family-actions"><a className="family-action family-action-primary" href={SITE.docsUrl}>Open documentation</a><Link className="family-action" href="/contact">Discuss integration</Link></div></div>
      </section>
      <section className="family-grid" aria-label="Infrastructure products">{capabilities.map(([label,copy,href,action]) => <article className="family-card" key={label}><span>Infrastructure</span><h2>{label}</h2><p>{copy}</p><a className="family-action" href={href}>{action}</a></article>)}</section>
      <p className="family-note">Infrastructure documentation distinguishes live, beta and planned capabilities. A public product surface never implies custody, settlement authority or unrestricted financial execution.</p>
    </div>
  </div>;
}

export default function InfrastructurePage() {
  return <><InfrastructurePageContent /><PageContext route="/infrastructure" /></>;
}
