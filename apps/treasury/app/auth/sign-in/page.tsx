import { Suspense } from 'react';
import { NeptliumMark, NeptliumWordmark } from '@neptlium/ui';
import { SignInForm } from './sign-in-form';

export default function TreasurySignInPage() {
  return (
    <main className="treasury-auth-shell">
      <section className="treasury-auth-card" aria-labelledby="treasury-sign-in-title">
        <div className="treasury-brand">
          <NeptliumMark size={28} tone="teal" />
          <span>
            <NeptliumWordmark width={98} decorative />
            <small>Treasury</small>
          </span>
        </div>
        <p className="treasury-eyebrow">Secure access</p>
        <h1 id="treasury-sign-in-title">Sign in to Neptlium Treasury</h1>
        <p>
          Use your Neptlium identity to access Treasury. Your personal Capital account stays separate.
          Organization access and financial permissions are verified before any business activity.
        </p>
        <Suspense fallback={<p role="status">Preparing sign in…</p>}>
          <SignInForm />
        </Suspense>
        {process.env.VERCEL_ENV === 'production' ? (
          <nav className="treasury-auth-form" aria-label="Account help">
            <a className="treasury-text-link" href="https://app.neptlium.com/forgot-password" referrerPolicy="no-referrer">
              Forgot password?
            </a>
            <a className="treasury-text-link" href="https://app.neptlium.com/auth/sign-up" referrerPolicy="no-referrer">
              Create a Neptlium identity
            </a>
            <a className="treasury-text-link" href="https://app.neptlium.com/" referrerPolicy="no-referrer">
              Go to personal Capital
            </a>
            <p>After registration or password recovery, return to Treasury to continue organization setup.</p>
          </nav>
        ) : null}
      </section>
    </main>
  );
}
