'use client';

import { useState, useTransition } from 'react';
import { Button } from '@neptlium/ui';
import type { NotificationReadResult } from './actions';

export function NotificationReadButton({
  label,
  action,
}: {
  readonly label: string;
  readonly action: () => Promise<NotificationReadResult>;
}) {
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function markRead() {
    setFailed(false);
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false as const }));
      setFailed(!result.ok);
    });
  }

  return (
    <div className="grid justify-items-start gap-1">
      <Button type="button" variant="outline" size="sm" loading={isPending} onClick={markRead}>
        {label}
      </Button>
      {failed ? (
        <p className="text-caption text-danger" role="alert">
          Read status could not be updated. Try again.
        </p>
      ) : null}
    </div>
  );
}
