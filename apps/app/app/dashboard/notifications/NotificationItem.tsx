'use client';

import { Badge } from '@neptlium/ui';
import { NotificationReadButton } from './NotificationReadButton';
import { markNotificationReadAction } from './actions';

export interface NotificationItemProps {
  readonly id: string;
  readonly category: string;
  readonly title: string;
  readonly body: string | null;
  readonly createdAt: string;
  readonly readAt: string | null;
}

export function NotificationItem({
  id,
  category,
  title,
  body,
  createdAt,
  readAt,
}: NotificationItemProps) {
  return (
    <li
      className={`flex flex-col items-start justify-between gap-3 rounded-md border p-4 sm:flex-row ${
        readAt ? 'border-border-hairline' : 'border-border-default bg-surface-2'
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{category}</Badge>
          <span className="text-body-sm font-medium text-text-primary">{title}</span>
        </div>
        {body && <p className="text-body-sm text-text-secondary">{body}</p>}
        <p className="text-caption text-text-muted">{new Date(createdAt).toLocaleString()}</p>
      </div>
      {!readAt && (
        <NotificationReadButton
          label="Mark as read"
          action={() => markNotificationReadAction(id)}
        />
      )}
    </li>
  );
}
