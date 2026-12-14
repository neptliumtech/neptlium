'use server';

import { refresh } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { markAllNotificationsRead, markNotificationRead } from '@/lib/api/client';

export type NotificationReadResult = { readonly ok: true } | { readonly ok: false };

async function updateReadState(update: () => Promise<unknown>): Promise<NotificationReadResult> {
  await requireUser();
  try {
    await update();
  } catch {
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<NotificationReadResult> {
  return updateReadState(() => markNotificationRead(notificationId));
}

export async function markAllNotificationsReadAction(): Promise<NotificationReadResult> {
  return updateReadState(markAllNotificationsRead);
}
