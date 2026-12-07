'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useProductBootstrap } from '@/components/product/ProductBootstrapProvider';

/** Header entry to notifications. The unread mark appears only when notifications loaded. */
export function NotificationsLink() {
  const pathname = usePathname();
  const { snapshot } = useProductBootstrap();
  const unread =
    snapshot.notifications.state === 'READY'
      ? snapshot.notifications.data.filter((item) => !item.readAt).length
      : 0;
  const label = unread ? `Notifications, ${unread} unread` : 'Notifications';
  return (
    <Link
      href="/dashboard/notifications"
      aria-label={label}
      title={label}
      aria-current={pathname === '/dashboard/notifications' ? 'page' : undefined}
      className="relative flex size-11 items-center justify-center rounded-md text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <Bell className="size-[18px]" aria-hidden="true" />
      {unread ? <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-accent-primary" aria-hidden="true" /> : null}
    </Link>
  );
}
