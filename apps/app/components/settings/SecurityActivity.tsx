'use client';

import { useProductBootstrap } from '@/components/product/ProductBootstrapProvider';
import { securityEventLabel } from '@/lib/account/security-activity';

/** Recorded sign-in history from the shared API bootstrap. Unavailable is never shown as empty. */
export function SecurityActivity() {
  const { snapshot } = useProductBootstrap();
  if (snapshot.settings.state !== 'READY') {
    return (
      <div className="op-empty-row">
        <strong>Security activity unavailable</strong>
        <span>We couldn’t load your recent security activity. Try again later.</span>
      </div>
    );
  }
  const events = snapshot.settings.data.securityActivity;
  if (events.length === 0) {
    return (
      <div className="op-empty-row">
        <strong>No security activity recorded</strong>
        <span>Neptlium hasn’t recorded any security events for your account.</span>
      </div>
    );
  }
  return (
    <ul className="wx-settings-events">
      {events.slice(0, 10).map((event) => (
        <li key={event.id}>
          <strong>{securityEventLabel(event.eventType)}</strong>
          <time dateTime={event.createdAt} suppressHydrationWarning>
            {new Date(event.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </time>
          {event.userAgent ? <small title={event.userAgent}>{event.userAgent}</small> : null}
        </li>
      ))}
    </ul>
  );
}
