'use client';

import { markAllNotificationsReadAction } from './actions';
import { NotificationReadButton } from './NotificationReadButton';

export function MarkAllReadButton() {
  return (
    <NotificationReadButton label="Mark all as read" action={markAllNotificationsReadAction} />
  );
}
