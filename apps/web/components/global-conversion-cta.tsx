'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { SITE } from '@/lib/content/site';

export function GlobalConversionCta() {
  const path = usePathname();
  if (['/', '/solutions', '/contact', '/capital', '/treasury', '/institutional', '/company', '/trust', '/legal', '/terms', '/privacy', '/risk-disclosure', '/aml-kyc', '/complaints', '/cookie-policy', '/accessibility', '/e-delivery'].includes(path) || path.startsWith('/auth')) return null;
  const personal = ['/capital', '/portfolio', '/investments', '/allocation'].some((route) => path === route || path.startsWith(route + '/'));
  return (
    <section className="elite-conversion marketing-conversion" aria-labelledby="global-conversion-title">
      <div className="elite-conversion-shell">
        <div className="elite-conversion-copy">
          <p className="elite-conversion-eyebrow">Neptlium</p>
          <h2 id="global-conversion-title">{personal ? 'Explore your next step with Capital.' : 'Start a conversation about your financial needs.'}</h2>
          <p className="elite-conversion-lead">{personal ? 'Explore personal account access and investment research.' : 'Discuss your business or institutional requirements with Neptlium.'}</p>
        </div>
        <div className="elite-conversion-actions elite-conversion-dual">
          {personal ? <a className="elite-conversion-primary" href={SITE.personalSignUpUrl}>Open Neptlium Capital <ArrowRight aria-hidden="true" /></a> : <Link className="elite-conversion-primary" href="/contact">Contact sales <ArrowRight aria-hidden="true" /></Link>}
          <Link className="elite-conversion-secondary" href={personal ? '/investments' : '/solutions'}>{personal ? 'Explore research' : 'Explore solutions'} <ArrowRight aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}
