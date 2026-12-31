'use client';

import { useEffect, useState, useTransition } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { getSignedDownloadUrlAction } from './actions';

const expiredMessage = {
  text: 'Download link expired. Prepare another link to try again.',
  isError: false,
};
const downloadError = 'Unable to generate a download link. Please try again.';

export interface DownloadButtonProps {
  readonly documentId: string;
}

export function DownloadButton({ documentId }: DownloadButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [link, setLink] = useState<{ readonly url: string; readonly expiresAt: number } | null>(
    null,
  );
  const [message, setMessage] = useState<{
    readonly text: string;
    readonly isError: boolean;
  } | null>(null);

  useEffect(() => {
    if (!link) return;
    const timeout = window.setTimeout(
      () => {
        setLink(null);
        setMessage(expiredMessage);
      },
      Math.max(0, link.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [link]);

  function prepareDownload() {
    setMessage(null);
    const requestedAt = Date.now();
    startTransition(async () => {
      const result = await getSignedDownloadUrlAction(documentId).catch(() => ({
        ok: false as const,
        error: downloadError,
      }));
      if (!result.ok) {
        setMessage({ text: result.error, isError: true });
        return;
      }
      const expiresAt = requestedAt + result.expiresIn * 1_000;
      if (expiresAt <= Date.now()) {
        setMessage(expiredMessage);
        return;
      }
      setLink({ url: result.url, expiresAt });
      setMessage({ text: 'Download ready. The link opens in a new tab.', isError: false });
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {link ? (
        <a
          className="op-button"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => {
            if (link.expiresAt > Date.now()) return;
            event.preventDefault();
            setLink(null);
            setMessage(expiredMessage);
          }}
        >
          Download file
        </a>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={prepareDownload}
          loading={isPending}
        >
          <Download className="size-3.5" aria-hidden="true" /> Prepare download
        </Button>
      )}
      {message ? (
        <p
          className={message.isError ? 'text-caption text-danger' : 'text-caption text-text-muted'}
          role={message.isError ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
