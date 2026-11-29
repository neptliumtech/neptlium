import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const topics = [
  { label: 'Funding and withdrawals', detail: 'Review available funding methods and account activity.', href: '/dashboard/capital' },
  { label: 'Investments', detail: 'Find investment information and available opportunities.', href: '/dashboard/invest' },
  { label: 'Identity verification', detail: 'Check your verification status and available steps.', href: '/dashboard/settings/verification' },
  { label: 'Account security', detail: 'Manage authentication and account protection.', href: '/dashboard/settings/security' },
  { label: 'Transfers and activity', detail: 'Review recorded transfers and other account events.', href: '/dashboard/activity' },
] as const;

export default function SupportPage() {
  return (
    <div className="op-stack">
      <header className="op-page-header">
        <div>
          <h1>Help &amp; Support</h1>
          <p>Find the right place to manage your Capital account.</p>
        </div>
      </header>
      <section className="op-panel" aria-labelledby="support-topics">
        <div className="op-section-heading">
          <h2 id="support-topics">Browse by topic</h2>
        </div>
        <div className="op-action-list op-support-topics">
          {topics.map(({ label, detail, href }) => (
            <Link key={href} href={href}>
              <span><strong>{label}</strong><small>{detail}</small></span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
