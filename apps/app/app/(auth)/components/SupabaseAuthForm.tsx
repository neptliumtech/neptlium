'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MailCheck } from 'lucide-react';
import { Button, Field, FieldHint, Input, Label } from '@neptlium/ui';
import { createSupabaseBrowserClient } from '@neptlium/lib/supabase/browser';
import { accountEntryHref, safeInternalPath } from '../auth-utils';
import { AuthNotice } from './AuthNotice';
import { EntryHeading } from './EntryHeading';

// Supabase Auth allows one confirmation email per address per 60 seconds.
const RESEND_COOLDOWN_SECONDS = 60;
const ERROR_ID = 'entry-error';

export function SupabaseAuthForm({
  mode,
  returnTo,
  notice = null,
}: {
  readonly mode: 'sign-in' | 'sign-up';
  readonly returnTo: string;
  /** Validated, customer-safe message for a failed email link. */
  readonly notice?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const destination = safeInternalPath(returnTo);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  function confirmationRedirect() {
    const callback = new URL('/auth/callback', window.location.origin);
    callback.searchParams.set('next', destination);
    return callback.toString();
  }

  async function resendConfirmation() {
    if (!pendingEmail || resendIn > 0 || resending || submitting) return;
    setResending(true);
    setResendStatus(null);
    try {
      const { error: resendError } = await createSupabaseBrowserClient().auth.resend({
        type: 'signup',
        email: pendingEmail,
        options: { emailRedirectTo: confirmationRedirect() },
      });
      setResendIn(RESEND_COOLDOWN_SECONDS);
      setResendStatus(
        resendError?.status === 429
          ? 'Too many requests. Wait a minute, then try again.'
          : 'If a confirmation is waiting for this address, a new email should arrive shortly.',
      );
    } catch {
      setResendStatus('We could not reach the email service. Try again.');
    } finally {
      setResending(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingEmail || submitting || resending) return;
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the six-digit code from your email.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error: verificationError } = await createSupabaseBrowserClient().auth.verifyOtp(
        {
          email: pendingEmail,
          token: code,
          type: 'email',
        },
      );
      if (verificationError || !data.session) {
        setError(
          verificationError?.status === 429
            ? 'Too many attempts. Wait before trying again.'
            : 'This code is invalid or has expired. Check the latest email or request a new code.',
        );
        return;
      }
      router.replace(destination);
      router.refresh();
    } catch {
      setError('We could not reach the verification service. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === 'sign-in') {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError(
            signInError.status === 429
              ? 'Too many sign-in attempts. Wait a few minutes, then try again.'
              : 'That email or password did not match. Try again or reset your password.',
          );
          return;
        }
        router.replace(destination);
        router.refresh();
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: confirmationRedirect() },
      });
      if (signUpError) {
        console.error('Supabase sign-up failed', { code: signUpError.code });
        setError(
          signUpError.code === 'weak_password'
            ? 'Choose a stronger password. Use at least 8 characters.'
            : 'We could not create your account. Review your details and try again.',
        );
        return;
      }
      if (data.session) {
        router.replace(destination);
        router.refresh();
        return;
      }
      // Supabase answers an already registered address with the same response and sends no
      // email, so this state must also lead an existing customer to sign-in or reset.
      setPendingEmail(email.trim());
      setResendIn(RESEND_COOLDOWN_SECONDS);
      setResendStatus(null);
      setPassword('');
    } catch {
      setError(
        'We could not reach the authentication service. Check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isSignIn = mode === 'sign-in';
  const maskedEmail = pendingEmail?.replace(/^(.).*?(@[^@]+)$/, '$1•••$2');
  const describedBy = error ? ERROR_ID : undefined;

  if (!isSignIn && pendingEmail) {
    return (
      <div>
        <EntryHeading title="Check your email" icon={<MailCheck className="size-5" />} live>
          If <strong className="font-semibold text-text-primary">{maskedEmail}</strong> can be used
          for a new account, we sent a confirmation email. Enter the six-digit code, or open the
          link in this browser.
        </EntryHeading>
        <form className="wx-entry-form" onSubmit={verifyCode} aria-busy={submitting}>
          <Field>
            <Label htmlFor="signup-email-code">Verification code</Label>
            <Input
              className="font-numeric tracking-[0.3em] tabular-nums"
              id="signup-email-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy}
              onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            />
          </Field>
          {error ? <AuthNotice id={ERROR_ID}>{error}</AuthNotice> : null}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={submitting}
            disabled={resending}
          >
            {submitting ? 'Verifying…' : 'Verify email'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            disabled={resendIn > 0 || resending || submitting}
            onClick={resendConfirmation}
          >
            {resending
              ? 'Sending…'
              : resendIn > 0
                ? `Resend email in ${resendIn}s`
                : 'Resend email'}
          </Button>
          {resendStatus ? <AuthNotice variant="info">{resendStatus}</AuthNotice> : null}
        </form>
        <div className="wx-entry-switch">
          <span>Already have a Neptlium account?</span>
          <Link className="wx-entry-link" href={accountEntryHref('sign-in', destination)}>
            Sign in
          </Link>
          <span aria-hidden="true">·</span>
          <Link className="wx-entry-link" href="/forgot-password">
            Reset password
          </Link>
        </div>
        <p className="wx-entry-aside">
          Wrong address?{' '}
          <button
            className="wx-entry-link"
            disabled={submitting || resending}
            onClick={() => {
              setCode('');
              setError(null);
              setPendingEmail(null);
              setResendStatus(null);
            }}
            type="button"
          >
            Change email
          </button>
        </p>
      </div>
    );
  }

  return (
    <div>
      <EntryHeading title={isSignIn ? 'Sign in' : 'Create your account'}>
        {isSignIn
          ? 'Use the email and password for your Neptlium account.'
          : 'Create your Neptlium account with email and password. You will confirm your email before setting up Wealth.'}
      </EntryHeading>

      {notice && !error ? (
        <div className="mb-4">
          <AuthNotice>{notice}</AuthNotice>
        </div>
      ) : null}

      <form className="wx-entry-form" onSubmit={submit} aria-busy={submitting}>
        <Field>
          <Label htmlFor={`${mode}-email`}>Email</Label>
          <Input
            id={`${mode}-email`}
            name="email"
            type="email"
            inputMode="email"
            autoComplete={isSignIn ? 'username' : 'email'}
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${mode}-password`}>Password</Label>
            {isSignIn ? (
              <Link className="wx-entry-link -my-3 text-[0.8125rem]" href="/forgot-password">
                Forgot password?
              </Link>
            ) : null}
          </div>
          <Input
            id={`${mode}-password`}
            name="password"
            type="password"
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            minLength={isSignIn ? undefined : 8}
            required
            value={password}
            aria-invalid={Boolean(error)}
            aria-describedby={
              [isSignIn ? null : 'sign-up-password-hint', describedBy].filter(Boolean).join(' ') ||
              undefined
            }
            onChange={(event) => setPassword(event.target.value)}
          />
          {isSignIn ? null : (
            <FieldHint id="sign-up-password-hint">Use at least 8 characters.</FieldHint>
          )}
        </Field>
        {error ? <AuthNotice id={ERROR_ID}>{error}</AuthNotice> : null}
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          {isSignIn
            ? submitting
              ? 'Signing in…'
              : 'Sign in'
            : submitting
              ? 'Creating account…'
              : 'Create account'}
        </Button>
      </form>

      <p className="wx-entry-switch">
        <span>{isSignIn ? 'New to Neptlium?' : 'Already have an account?'}</span>
        <Link
          className="wx-entry-link"
          href={accountEntryHref(isSignIn ? 'sign-up' : 'sign-in', destination)}
        >
          {isSignIn ? 'Create account' : 'Sign in'}
        </Link>
      </p>
    </div>
  );
}
