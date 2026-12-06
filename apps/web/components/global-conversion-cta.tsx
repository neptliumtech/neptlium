'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { SITE } from '@/lib/content/site';

export function GlobalConversionCta() {
  const path = usePathname();
  if (['/', '/solutions', '/contact', '/capital', '/treasury', '/institutional', '/company', '/trust', '/legal', '/terms', '/privacy', '/risk-disclosure', '/aml-kyc', '/complaints', '/cookie-policy', '/accessibility', '/e-delivery'].includes(path) || path.startsWith('/auth')) return null;
  const personal = ['/capital', '/portfolio', '/investments', '/allocation', '/intelligence', '/products/performance', '/products/capital-universe'].some((route) => path === route || path.startsWith(route + '/'));
  const business = ['/payments', '/solutions/treasury-coordination', '/solutions/capital-visibility'].includes(path);
  const corporate = path.startsWith('/company/') || path === '/press';
  const content = personal
    ? { title: 'Start with a clearer view of your capital.', lead: 'Create a Neptlium Capital account, or keep exploring the research behind each theme.', primary: { label: 'Get started', href: SITE.personalSignUpUrl }, secondary: { label: 'Explore research', href: '/investments' } }
    : business
      ? { title: 'Bring your business finances into focus.', lead: 'Discuss your organization’s requirements, or sign in if Treasury is already set up for you.', primary: { label: 'Contact us', href: '/contact#treasury' }, secondary: { label: 'Treasury access', href: SITE.businessAppUrl } }
      : corporate ? { title: 'Connect with Neptlium.', lead: 'Discuss company information, collaboration or media requirements.', primary: { label: 'Contact us', href: '/contact' }, secondary: { label: 'About Neptlium', href: '/company' } }
      : { title: 'Find the right direction for your finances.', lead: 'Open a Neptlium Capital account as an individual, or speak with Neptlium about business and institutional needs.', primary: { label: 'Get started', href: SITE.personalSignUpUrl }, secondary: { label: 'Contact us', href: '/contact' } };
  return (
    <section className="elite-conversion marketing-conversion" aria-labelledby="global-conversion-title">
      <div className="elite-conversion-shell">
        <div className="elite-conversion-copy">
          <p className="elite-conversion-eyebrow">Neptlium</p>
          <h2 id="global-conversion-title">{content.title}</h2>
          <p className="elite-conversion-lead">{content.lead}</p>
        </div>
        <div className="elite-conversion-actions elite-conversion-dual">
          <Link className="elite-conversion-primary" href={content.primary.href}>{content.primary.label} <ArrowRight aria-hidden="true" /></Link>
          <Link className="elite-conversion-secondary" href={content.secondary.href}>{content.secondary.label} <ArrowRight aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}
