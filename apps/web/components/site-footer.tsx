import Link from 'next/link';
import { Brand } from './brand';
import { SocialIcon } from './social-icon';
import { AppearanceControl } from './appearance-control';
import { FOOTER_UTILITY_LINKS, FOOTER_NAVIGATION } from '@/lib/content/public-architecture';
import { DISCLOSURES, SITE, FOOTER_SOCIAL_LINKS } from '@/lib/content/site';
import { MarketingIcon } from './marketing-icon';
import foot from './site-footer.module.css';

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
        <div className={`neptlium-footer-directory ${foot.directory}`}>
          <div className="neptlium-minimal-footer__identity">
            <Brand />
            <p>Capital, intelligently managed.</p>
            <span>A capital operating platform for individuals and organizations, with a developing institutional direction.</span>
            <a className={foot.contact} href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>
          </div>
          {FOOTER_NAVIGATION.map((group) => (
            <nav className={`footer-desktop-group ${foot.desktopGroup}`} key={group.label} aria-label={group.label}>
              <strong>{group.label}</strong>
              {group.links.map(({ label, href }) => (
                <Link key={href} href={href}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
          {/* Phones collapse the four domains into native disclosures; access stays expanded below. */}
          <div className={`footer-mobile-directory ${foot.mobileDirectory}`}>
            {FOOTER_NAVIGATION.map((group) => (
              <details key={group.label}>
                <summary>{group.label}<MarketingIcon name="expand" /></summary>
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
          <nav className={`footer-account-group ${foot.accountGroup}`} aria-label="Account access">
            <strong>Access</strong>
            <a href={SITE.personalSignInUrl}>Sign in</a>
            <a href={SITE.personalSignUpUrl}>Open a Capital account</a>
            <a href={SITE.businessAppUrl}>Treasury access</a>
            <Link href="/institutional">Institutional interest</Link>
            <Link href="/pricing">Access and pricing</Link>
          </nav>
        </div>
        <nav className="neptlium-minimal-footer__social" aria-label="Social media">
          <strong>Follow Neptlium</strong>
          <div className="footer-social-links">
            {FOOTER_SOCIAL_LINKS.map(({ label, icon, href }) => (
              <a key={label} href={href} aria-label={label} title={label}>
                <SocialIcon name={icon} />
              </a>
            ))}
          </div>
        </nav>
        <p className="neptlium-minimal-footer__disclosure">{DISCLOSURES.general}</p>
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
