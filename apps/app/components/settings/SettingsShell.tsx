import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeft, Info } from 'lucide-react';
import { SettingsNavLink } from './SettingsNavLink';

/** Settings information architecture. Every route exists; a destination never implies capability. */
export const settingsSections = [
  {
    title: 'Account',
    destinations: [
      ['Profile', '/dashboard/settings/profile'],
      ['Account', '/dashboard/settings/account'],
      ['Security', '/dashboard/settings/security'],
      ['Verification', '/dashboard/settings/verification'],
    ],
  },
  {
    title: 'Preferences',
    destinations: [
      ['Appearance', '/dashboard/settings/appearance'],
      ['Notifications', '/dashboard/settings/notifications'],
    ],
  },
  {
    title: 'Payments and addresses',
    destinations: [
      ['Payment methods', '/dashboard/settings/payment-methods'],
      ['Addresses', '/dashboard/settings/addresses'],
    ],
  },
  {
    title: 'Privacy and help',
    destinations: [
      ['Privacy', '/dashboard/settings/privacy'],
      ['Help & Support', '/dashboard/settings/support'],
    ],
  },
] as const;

export type SettingsHref = (typeof settingsSections)[number]['destinations'][number][1];

export function SettingsShell({
  title,
  description,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="wx-settings settings-experience">
      <Link href="/dashboard/settings" className="settings-back">
        <ChevronLeft size={16} aria-hidden="true" /> Settings
      </Link>
      <header className="wx-settings-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      <div className="settings-layout">
        <nav aria-label="Settings navigation" className="settings-navigation">
          {settingsSections.map((section) => (
            <div key={section.title} className="settings-navigation-group">
              <p>{section.title}</p>
              {section.destinations.map(([label, href]) => (
                <SettingsNavLink key={href} href={href}>{label}</SettingsNavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="settings-content">{children}</div>
      </div>
    </div>
  );
}

export function SettingsPanel({
  title,
  description,
  action,
  children,
  id,
}: {
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
  readonly children?: ReactNode;
  readonly id: string;
}) {
  return (
    <section className="op-panel wx-panel wx-settings-panel" aria-labelledby={id}>
      <div className="op-section-heading">
        <div>
          <h2 id={id}>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A truthful empty or not-available state. It never stands in for a value. */
export function TruthfulUnavailable({
  title,
  detail,
  children,
}: {
  readonly title: string;
  readonly detail: string;
  readonly children?: ReactNode;
}) {
  return (
    <section className="op-panel wx-panel wx-settings-panel">
      <div className="wx-settings-unavailable">
        <Info size={18} aria-hidden="true" />
        <div>
          <strong>{title}</strong>
          <p>{detail}</p>
          {children}
        </div>
      </div>
    </section>
  );
}
