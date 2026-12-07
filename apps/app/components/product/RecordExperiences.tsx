'use client';

import Link from 'next/link';
import { ArrowRight, Bell, Building2, FileText, ShieldCheck, UserRound } from 'lucide-react';
import { useProductBootstrap } from './ProductBootstrapProvider';
import { ProductStateBadge } from './ProductState';
import {
  SectionHeading,
  TextFigure,
  UnknownFigure,
  WealthFigure,
  WealthPageHeader,
  WealthStrip,
} from './WealthLayout';
import { DownloadButton } from '@/app/dashboard/documents/DownloadButton';
import { NotificationItem } from '@/app/dashboard/notifications/NotificationItem';
import { MarkAllReadButton } from '@/app/dashboard/notifications/MarkAllReadButton';

function Header({
  eyebrow,
  title,
  description,
  action,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly action?: React.ReactNode;
}) {
  return (
    <header className="op-page-header">
      <div>
        <p className="op-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="op-header-actions">{action}</div> : null}
    </header>
  );
}

export function CompaniesExperience() {
  return (
    <div className="op-stack">
      <Header
        eyebrow="Invest"
        title="Companies"
        description="Investment entities and portfolio context, without inferred exposure or invented valuation."
      />
      <section className="op-panel">
        <SectionHeading label="Investment context" title="Companies" />
        <div className="op-evidence-canvas">
          <div className="op-evidence-grid" aria-hidden="true" />
          <div className="op-evidence-message">
            <Building2 size={18} />
            <strong>No authenticated company exposure projection is available</strong>
            <p>
              Neptlium will not infer portfolio exposure from public market research. Company rows
              will appear here when investment relationships and position context are provided by an
              authoritative account projection.
            </p>
          </div>
        </div>
      </section>
      <section className="op-panel">
        <SectionHeading label="Research" title="Market context" />
        <div className="op-empty-row">
          <strong>Public company research remains separate from customer holdings.</strong>
          <span>
            This separation prevents research coverage from being mistaken for an investment
            relationship.
          </span>
        </div>
        <Link className="op-inline-link" href="/dashboard/research">
          Open research <ArrowRight size={14} />
        </Link>
      </section>
    </div>
  );
}

export function DocumentsExperience() {
  const { snapshot } = useProductBootstrap();
  const documents = snapshot.documents.state === 'READY' ? snapshot.documents.data : null;
  const latest = documents?.reduce<string | null>(
    (current, document) => (!current || document.createdAt > current ? document.createdAt : current),
    null,
  );
  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Documents"
        description="Statements, reports and account files for your personal Wealth account."
      />
      <WealthStrip
        label="Document summary"
        note={
          documents === null
            ? 'Your documents could not be loaded. This does not mean there are none.'
            : null
        }
      >
        <WealthFigure label="Files">
          {documents ? <TextFigure>{documents.length}</TextFigure> : <UnknownFigure label="Files" />}
        </WealthFigure>
        <WealthFigure label="Most recent">
          {latest ? (
            <TextFigure>{new Date(latest).toLocaleDateString()}</TextFigure>
          ) : documents ? (
            <TextFigure>None</TextFigure>
          ) : (
            <UnknownFigure label="Most recent" />
          )}
        </WealthFigure>
      </WealthStrip>
      <section className="op-panel wx-panel">
        <SectionHeading label="Document record" title="Available files" />
        {documents === null ? (
          <div className="op-empty-row">
            <strong>Documents unavailable</strong>
            <span>We could not load your documents right now. Try again shortly.</span>
          </div>
        ) : documents.length === 0 ? (
          <div className="op-empty-row">
            <strong>No documents yet</strong>
            <span>Statements, reports and account files will appear when they are recorded.</span>
          </div>
        ) : (
          <div className="op-document-list">
            {documents.map((document) => (
              <div className="op-document-row" key={document.id}>
                <FileText size={16} aria-hidden="true" />
                <div>
                  <strong>{document.title}</strong>
                  <span>
                    {document.category.replaceAll('_', ' ')} ·{' '}
                    {new Date(document.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <DownloadButton documentId={document.id} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function NotificationsExperience() {
  const { snapshot } = useProductBootstrap();
  const notifications =
    snapshot.notifications.state === 'READY' ? snapshot.notifications.data : null;
  const unread = notifications?.filter((item) => !item.readAt).length ?? 0;
  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Notifications"
        description="Account, security and financial-lifecycle notices that require awareness or action."
        actions={unread > 0 ? <MarkAllReadButton /> : undefined}
      />
      <WealthStrip
        label="Notification summary"
        note={
          notifications === null
            ? 'Your notifications could not be loaded. This does not mean there are none.'
            : null
        }
      >
        <WealthFigure label="Unread">
          {notifications ? <TextFigure>{unread}</TextFigure> : <UnknownFigure label="Unread" />}
        </WealthFigure>
        <WealthFigure label="Total">
          {notifications ? (
            <TextFigure>{notifications.length}</TextFigure>
          ) : (
            <UnknownFigure label="Total" />
          )}
        </WealthFigure>
      </WealthStrip>
      <section className="op-panel wx-panel">
        <SectionHeading label="Inbox" title="Inbox" />
        {notifications === null ? (
          <div className="op-empty-row">
            <strong>Notifications unavailable</strong>
            <span>We could not load your notifications right now. Try again shortly.</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="op-empty-row">
            <strong>No notifications</strong>
            <span>There are no account notices for you right now.</span>
          </div>
        ) : (
          <ul className="op-notification-list">
            {notifications.map((item) => (
              <NotificationItem key={item.id} {...item} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SettingsExperience() {
  const { snapshot } = useProductBootstrap();
  const settings = snapshot.settings.state === 'READY' ? snapshot.settings.data : null;
  const account = settings?.profile ?? snapshot.account;
  const security = settings?.securityActivity ?? [];
  return (
    <div className="op-stack">
      <Header
        eyebrow="Account"
        title="Settings"
        description="Profile, identity verification and security for your personal Neptlium Wealth account."
      />
      <section className="op-grid-2">
        <article className="op-panel">
          <SectionHeading label="Profile" title="Personal account" />
          <div className="op-settings-list">
            <div>
              <UserRound size={16} />
              <span>
                <small>Name</small>
                <strong>{account.fullName ?? account.displayName ?? 'Not provided'}</strong>
              </span>
            </div>
            <div>
              <Bell size={16} />
              <span>
                <small>Email</small>
                <strong>{account.email ?? 'Not provided'}</strong>
              </span>
            </div>
          </div>
          {/* complianceStatus is account standing, not identity verification; it is never shown as verification. */}
          <Link className="op-inline-link" href="/dashboard/settings/profile">
            Edit profile <ArrowRight size={14} />
          </Link>
          <Link className="op-inline-link" href="/dashboard/settings/verification">
            Verify your identity <ArrowRight size={14} />
          </Link>
        </article>
        <article className="op-panel">
          <SectionHeading label="Business" title="Need an organization workspace?" />
          <div className="op-empty-row">
            <strong>Your personal Wealth account stays separate.</strong>
            <span>
              Neptlium Treasury creates or joins an organization with its own ownership, permissions
              and financial context.
            </span>
          </div>
          <Link className="op-inline-link" href="/dashboard/treasury-upgrade">
            Explore Treasury <ArrowRight size={14} />
          </Link>
        </article>
      </section>
      <section className="op-panel">
        <SectionHeading label="Security" title="Recent security activity" />
        {settings === null ? (
          <div className="op-empty-row">
            <strong>Security activity unavailable</strong>
            <span>Settings could not be loaded.</span>
          </div>
        ) : security.length === 0 ? (
          <div className="op-empty-row">
            <strong>No recent security activity</strong>
            <span>No security events are present in the current projection.</span>
          </div>
        ) : (
          <div className="op-security-list">
            {security.slice(0, 12).map((event) => (
              <div key={event.id}>
                <ShieldCheck size={15} />
                <span>
                  <strong>{event.eventType.replaceAll('_', ' ')}</strong>
                  <small>
                    {new Date(event.createdAt).toLocaleString()}
                    {event.userAgent ? ` · ${event.userAgent}` : ''}
                  </small>
                </span>
                <ProductStateBadge state="AVAILABLE">Recorded</ProductStateBadge>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
