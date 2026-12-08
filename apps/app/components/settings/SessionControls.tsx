'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@neptlium/ui';
import { createSupabaseBrowserClient } from '@neptlium/lib/supabase/browser';

type Scope = 'local' | 'others' | 'global';

export function SessionControls({ lastSignInAt }: { readonly lastSignInAt: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState<Scope | null>(null);
  const [message, setMessage] = useState<{
    readonly kind: 'error' | 'success';
    readonly text: string;
  } | null>(null);

  async function signOut(scope: Scope) {
    setBusy(scope);
    setMessage(null);
    try {
      const { error } = await createSupabaseBrowserClient().auth.signOut({ scope });
      if (error) {
        setMessage({ kind: 'error', text: 'We couldn’t sign you out. Try again.' });
        return;
      }
      if (scope === 'others') {
        setMessage({ kind: 'success', text: 'You’ve been signed out on all other devices.' });
        return;
      }
      router.replace('/auth/sign-in');
      router.refresh();
    } catch {
      setMessage({ kind: 'error', text: 'We couldn’t sign you out. Try again.' });
    } finally {
      setBusy(null);
    }
  }

  const actions: ReadonlyArray<readonly [Scope, string, string]> = [
    ['others', 'Sign out on other devices', 'Keeps you signed in here.'],
    ['global', 'Sign out everywhere', 'Includes this device.'],
    ['local', 'Sign out of this device', 'Other devices stay signed in.'],
  ];

  return (
    <div className="grid gap-4">
      <dl className="wx-settings-facts">
        <div>
          <dt>This device</dt>
          <dd>
            {lastSignInAt ? (
              <time dateTime={lastSignInAt} suppressHydrationWarning>
                Signed in{' '}
                {new Date(lastSignInAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </time>
            ) : (
              'Sign-in time isn’t available'
            )}
          </dd>
        </div>
      </dl>
      <ul className="wx-settings-session-actions">
        {actions.map(([scope, label, detail]) => (
          <li key={scope}>
            <span>
              <strong>{label}</strong>
              <small>{detail}</small>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onClick={() => signOut(scope)}
              aria-label={label}
            >
              {busy === scope ? 'Signing out…' : 'Sign out'}
            </Button>
          </li>
        ))}
      </ul>
      {message ? (
        <p
          className={message.kind === 'error' ? 'text-sm text-danger' : 'text-sm text-success'}
          role={message.kind === 'error' ? 'alert' : 'status'}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
