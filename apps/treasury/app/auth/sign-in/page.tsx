import { Suspense } from 'react';
import { NeptliumMark, NeptliumWordmark } from '@neptlium/ui';
import { SignInForm } from './sign-in-form';

export default function TreasurySignInPage() {
  return <main className="treasury-auth-shell">
    <section className="treasury-auth-card" aria-labelledby="treasury-sign-in-title">
      <div className="treasury-brand"><NeptliumMark size={28} tone="teal" /><span><NeptliumWordmark width={98} decorative /><small>Treasury</small></span></div>
      <p className="treasury-eyebrow">Secure access</p>
      <h1 id="treasury-sign-in-title">Sign in to Neptlium Treasury</h1>
      <p>Authentication establishes your identity. Organization membership, policy, approval and treasury authority are verified separately by server-owned systems.</p>
      <Suspense fallback={<p role="status">Preparing sign in…</p>}><SignInForm /></Suspense>
    </section>
  </main>;
}
