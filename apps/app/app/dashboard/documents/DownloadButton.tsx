'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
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
  const prepareButton = useRef<HTMLButtonElement>(null);
  const downloadLink = useRef<HTMLAnchorElement>(null);
  const restoreFocus = useRef(false);

  const expireLink = useCallback(() => {
    restoreFocus.current = document.activeElement === downloadLink.current;
    setLink(null);
    setMessage(expiredMessage);
  }, []);

  useLayoutEffect(() => {
    if (restoreFocus.current && document.activeElement === document.body) {
      (link ? downloadLink.current : prepareButton.current)?.focus();
    }
    restoreFocus.current = false;
  }, [link]);

  useEffect(() => {
    if (!link) return;
    const timeout = window.setTimeout(
      expireLink,
      Math.max(0, link.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [link, expireLink]);

  function prepareDownload() {
    if (isPending) return;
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
      restoreFocus.current = document.activeElement === prepareButton.current;
      setLink({ url: result.url, expiresAt });
      setMessage({ text: 'Download ready. The link opens in a new tab.', isError: false });
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {link ? (
        <a
          ref={downloadLink}
          className="op-button"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(event) => {
            if (link.expiresAt > Date.now()) return;
            event.preventDefault();
            expireLink();
          }}
        >
          Download file
        </a>
      ) : (
        <Button
          ref={prepareButton}
          type="button"
          variant="outline"
          size="sm"
          onClick={prepareDownload}
          aria-disabled={isPending}
          aria-busy={isPending}
        >
          <Download className="size-3.5" aria-hidden="true" />
          {isPending ? 'Preparing download…' : 'Prepare download'}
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
