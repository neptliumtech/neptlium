'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createSupabaseBrowserClient } from '@neptlium/lib/supabase/browser';
import { resolveTreasuryReturnDestination } from '../return-destination';

export function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const result = await supabase.auth.signInWithPassword({ email, password });
      if (result.error || !result.data.session) {
        setError('Unable to sign in. Check your credentials and try again.');
        return;
      }
      const destination = resolveTreasuryReturnDestination(search.getAll('next'));
      router.replace(destination);
      router.refresh();
    } catch {
      setError('Sign-in is temporarily unavailable. Please try again.');
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form className="treasury-auth-form" onSubmit={submit} aria-busy={pending}>
      <label>
        <span>Email</span>
        <input
          required
          autoComplete="email"
          type="email"
          value={email}
          disabled={pending}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        <span>Password</span>
        <input
          required
          autoComplete="current-password"
          type="password"
          value={password}
          disabled={pending}
          onChange={(event) => setPassword(event.target.value)}
        />
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
