import Link from 'next/link';
import type { ReactNode } from 'react';
import { NeptliumMark } from '@neptlium/ui';
import { treasuryMobileItems, type TreasurySection } from './navigation';

/** Treasury mobile chrome for the shared AppShell: context header plus institutional bottom navigation. */
export function TreasuryMobileNavigation({
  section,
  title,
  actions,
}: {
  readonly section: TreasurySection;
  readonly title: string;
  /** Header actions such as search and the account entry. */
  readonly actions: ReactNode;
}) {
  return (
    <>
      <div className="treasury-mobile-header">
        <NeptliumMark size={22} tone="teal" />
        <div>
          <span>Treasury</span>
          <strong>{title}</strong>
        </div>
        <div className="treasury-mobile-actions">{actions}</div>
      </div>
      <nav className="treasury-mobile" aria-label="Institutional mobile navigation">
        {treasuryMobileItems.map((item) => (
          <Link
            key={item.href + item.label}
            href={item.href}
            aria-current={item.sections.includes(section) ? 'page' : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>
            <small>{item.label}</small>
          </Link>
        ))}
      </nav>
    </>
  );
}
