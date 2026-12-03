"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@neptlium/lib/supabase/browser";

export default function MfaChallengePage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);

  const startChallenge = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) {
        setError("Your authenticator could not be loaded.");
        return;
      }
      const factor = factors.totp.find((item) => item.status === "verified");
      if (!factor) {
        router.replace("/mfa/enroll");
        return;
      }
      setFactorId(factor.id);
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId: factor.id });
      if (challengeError || !challenge?.id) {
        setError("A verification challenge could not be created.");
        return;
      }
      setChallengeId(challenge.id);
    } catch {
      setError("Your authenticator could not be reached.");
    } finally {
      setBusy(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    void startChallenge();
  }, [startChallenge]);

  async function verifyCode() {
    if (!factorId || !challengeId || !/^\d{6,8}$/.test(code)) {
      setError("Enter the current code from your authenticator app.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId,
        code,
      });
      if (verifyError) {
        setError("The authenticator code was not accepted. Try again.");
        return;
      }
      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance.currentLevel !== "aal2" || assurance.nextLevel !== "aal2") {
        setError("The session has not reached the required security level.");
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      router.replace(user?.email?.toLowerCase() === "neptlium@gmail.com" ? "/owner-setup" : "/dashboard");
      router.refresh();
    } catch {
      setError("Multi-factor verification could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md items-center px-6 py-12">
      <section className="w-full rounded-xl border border-border-default bg-surface-card p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Neptlium security</p>
        <h1 className="mt-3 text-2xl font-semibold text-text-primary">Verify your identity</h1>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Enter the current code from your verified authenticator app to continue to Admin.
        </p>
        <label className="mt-7 block text-sm font-medium text-text-primary">
          Authenticator code
          <input
            className="mt-2 w-full rounded-lg border border-border-default bg-surface-primary px-3 py-3 font-mono text-center text-lg tracking-[0.3em] text-text-primary"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,8}"
            maxLength={8}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
          />
        </label>
        <button className="mt-5 w-full rounded-lg bg-text-primary px-4 py-3 text-sm font-semibold text-surface-card disabled:opacity-60" disabled={busy || code.length < 6 || !challengeId} onClick={verifyCode} type="button">
          {busy ? "Verifying…" : "Verify and continue"}
        </button>
        <button className="mt-3 w-full px-4 py-2 text-xs font-medium text-text-muted hover:text-text-primary disabled:opacity-60" disabled={busy} onClick={startChallenge} type="button">
          Send a new challenge
        </button>
        {error ? <p className="mt-4 text-sm text-danger-text" role="alert">{error}</p> : null}
      </section>
    </main>
  );
}
