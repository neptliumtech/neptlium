import Link from 'next/link';
import { Brand } from './brand';
import { AppearanceControl } from './appearance-control';
import { FOOTER_UTILITY_LINKS, FOOTER_NAVIGATION } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';

const groups = FOOTER_NAVIGATION.map((group) => ({
  label: group.label,
  links: [
    ...(group.label === 'Solutions' ? [{ label: 'All solutions', href: group.href }] : []),
    ...group.links,
  ],
}));

const legalLinks = [
  ['Legal', '/legal'],
  ['Terms', '/terms'],
  ['Privacy', '/privacy'],
  ['Risk disclosures', '/risk-disclosure'],
  ['E-delivery', '/e-delivery'],
  ['Cookies', '/cookie-policy'],
  ['AML/KYC', '/aml-kyc'],
  ['Complaints', '/complaints'],
  ['Accessibility', '/accessibility'],
] as const;

export function SiteFooter() {
  return (
    <footer className="neptlium-minimal-footer" data-sovereign-plane="obsidian" aria-label="Neptlium footer">
      <div className="neptlium-minimal-footer__shell">
        <div className="neptlium-footer-directory">
          <div className="neptlium-minimal-footer__identity">
            <Brand />
            <p>Capital, intelligently managed.</p>
            <span>Financial technology for individuals and businesses, with a developing institutional direction.</span>
          </div>
          {groups.map((group) => (
            <nav className="footer-desktop-group" key={group.label} aria-label={group.label}>
              <strong>{group.label}</strong>
              {group.links.map(({ label, href }) => (
                <Link key={href} href={href}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
          <div className="footer-mobile-directory" aria-label="Footer directory">
            {groups.map((group) => (
              <details key={group.label}>
                <summary>{group.label}</summary>
                <nav aria-label={group.label}>
                  {group.links.map(({ label, href }) => (
                    <Link key={href} href={href}>
                      {label}
                    </Link>
                  ))}
                </nav>
              </details>
            ))}
          </div>
          <nav className="footer-account-group" aria-label="Account access">
            <strong>Account access</strong>
            <a href={SITE.personalSignInUrl}>Sign in</a>
            <a href={SITE.personalSignUpUrl}>Open Capital</a>
            <a href={SITE.businessAppUrl}>Treasury access</a>
          </nav>
        </div>
        <div className="neptlium-minimal-footer__base">
          <nav className="neptlium-minimal-footer__legal" aria-label="Legal">
            {legalLinks.map(([label, href]) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
          <nav className="neptlium-minimal-footer__legal" aria-label="Service and developer links">
            {FOOTER_UTILITY_LINKS.map(({ label, href }) => (
              <Link key={href} href={href}>{label}</Link>
            ))}
            <a href={SITE.statusUrl}>System status</a>
          </nav>
          <AppearanceControl />
          <span className="neptlium-minimal-footer__copyright">
            © {new Date().getFullYear()} Neptlium
          </span>
        </div>
      </div>
    </footer>
  );
}
