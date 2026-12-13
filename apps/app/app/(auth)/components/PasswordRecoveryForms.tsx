'use client';

import { useActionState, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { KeyRound, MailCheck } from 'lucide-react';
import { Button, Field, Input, Label } from '@neptlium/ui';
import { createSupabaseBrowserClient } from '@neptlium/lib/supabase/browser';
import { isValidEmail } from '../auth-utils';
import { RECOVERY_REDIRECT_PATH } from '../recovery';
import { resetPasswordAction, type ResetPasswordState } from '../reset-password/actions';
import { AuthNotice } from './AuthNotice';
import { EntryHeading } from './EntryHeading';
import { PasswordRequirements } from './PasswordRequirements';

const ERROR_ID = 'recovery-error';

function ReturnToSignIn() {
  return (
    <p className="wx-entry-switch">
      <span>Remembered it?</span>
      <Link href="/auth/sign-in" className="wx-entry-link">
        Return to sign in
      </Link>
    </p>
  );
}

export function PasswordRecoveryRequestForm({ linkInvalid }: { readonly linkInvalid: boolean }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!isValidEmail(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const redirectTo = new URL(RECOVERY_REDIRECT_PATH, window.location.origin).toString();
      const { error: requestError } =
        await createSupabaseBrowserClient().auth.resetPasswordForEmail(email.trim(), {
          redirectTo,
        });
      // Rate limits are the only error worth surfacing; never reveal whether an account exists.
      if (requestError?.status === 429) {
        setError('Too many requests. Wait a few minutes and try again.');
        return;
      }
      setSent(true);
    } catch {
      setError('We couldn’t send the email. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div>
        <EntryHeading title="Check your email" icon={<MailCheck className="size-5" />} live>
          If an account exists for {email.trim()}, we’ve sent a link to reset your password. Open it
          in this browser. The link expires after a short time.
        </EntryHeading>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          onClick={() => setSent(false)}
        >
          Use a different email
        </Button>
        <ReturnToSignIn />
      </div>
    );
  }

  return (
    <div>
      <EntryHeading title="Reset your password" icon={<KeyRound className="size-5" />}>
        Enter the email for your Neptlium account and we’ll send you a reset link.
      </EntryHeading>
      {linkInvalid ? (
        <div className="mb-4">
          <AuthNotice>
            That reset link is invalid or has expired. Request a new one below.
          </AuthNotice>
        </div>
      ) : null}
      <form className="wx-entry-form" onSubmit={submit} noValidate aria-busy={submitting}>
        <Field>
          <Label htmlFor="recovery-email">Email</Label>
          <Input
            id="recovery-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? ERROR_ID : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        {error ? <AuthNotice id={ERROR_ID}>{error}</AuthNotice> : null}
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {submitting ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
      <ReturnToSignIn />
    </div>
  );
}

const initialReset: ResetPasswordState = { error: null };

export function PasswordResetForm() {
  const [password, setPassword] = useState('');
  const [state, action, pending] = useActionState(resetPasswordAction, initialReset);
  return (
    <div>
      <EntryHeading title="Choose a new password" icon={<KeyRound className="size-5" />}>
        After you reset it, you’ll be signed out everywhere and can sign in with your new password.
      </EntryHeading>
      <form className="wx-entry-form" action={action} aria-busy={pending}>
        <Field>
          <Label htmlFor="reset-password">New password</Label>
          <Input
            id="reset-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            aria-invalid={Boolean(state.error)}
            aria-describedby={['reset-password-requirements', state.error ? ERROR_ID : null]
              .filter(Boolean)
              .join(' ')}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordRequirements id="reset-password-requirements" password={password} />
        </Field>
        <Field>
          <Label htmlFor="reset-password-confirm">Confirm new password</Label>
          <Input
            id="reset-password-confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={Boolean(state.error)}
            aria-describedby={state.error ? ERROR_ID : undefined}
          />
        </Field>
        {state.error ? <AuthNotice id={ERROR_ID}>{state.error}</AuthNotice> : null}
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          {pending ? 'Resetting…' : 'Reset password'}
        </Button>
      </form>
    </div>
  );
}
