"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@neptlium/lib/supabase/browser";

export default function MfaEnrollmentPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function beginEnrollment() {
    setError(null);
    setBusy(true);
    try {
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) {
        setError("Authenticator enrollment could not be started.");
        return;
      }
      if (factors.all.some((factor) => factor.factor_type === "totp" && factor.status === "verified")) {
        router.replace("/mfa/challenge");
        return;
      }
      // An abandoned enrollment leaves an unverified factor that blocks a new one.
      for (const factor of factors.all) {
        if (factor.factor_type === "totp" && factor.status === "unverified") {
          const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (unenrollError) {
            setError("Authenticator enrollment could not be started.");
            return;
          }
        }
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Neptlium Admin",
      });
      if (enrollError || !data?.totp?.qr_code || !data.totp.secret) {
        setError("Authenticator enrollment could not be started.");
        return;
      }
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
    } catch {
      setError("Authenticator enrollment could not be started.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyEnrollment() {
    if (!factorId || !/^\d{6,8}$/.test(code)) {
      setError("Enter the current code from your authenticator app.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError || !challenge?.id) {
        setError("A verification challenge could not be created.");
        return;
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code,
      });
      if (verifyError) {
        setError("The authenticator code was not accepted. Check the code and try again.");
        return;
      }
      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError || assurance.currentLevel !== "aal2" || assurance.nextLevel !== "aal2") {
        setError("Multi-factor verification did not reach the required security level.");
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Multi-factor verification could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md items-center px-6 py-12">
      <section className="w-full rounded-xl border border-border-default bg-surface-1 p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Neptlium security</p>
        <h1 className="mt-3 text-2xl font-semibold text-text-primary">Protect your Admin account</h1>
        <p className="mt-2 text-sm leading-6 text-text-muted">
          Set up an authenticator app. Administrative access requires a verified second factor; it still does not grant administrative authority by itself.
        </p>
        {!factorId ? (
          <button className="mt-7 w-full rounded-lg bg-accent-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" disabled={busy} onClick={beginEnrollment} type="button">
            {busy ? "Preparing…" : "Set up authenticator"}
          </button>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-border-default bg-surface-2 p-4 text-center">
              <p className="text-xs text-text-muted">Scan this QR code with your authenticator app</p>
              <img className="mx-auto mt-4 h-48 w-48 rounded bg-white p-2" src={qrCode} alt="Authenticator enrollment QR code" />
              <p className="mt-4 text-xs text-text-muted">Or enter this setup key manually</p>
              <code className="mt-2 block break-all rounded bg-surface-1 p-3 text-xs text-text-primary">{secret}</code>
            </div>
            <label className="block text-sm font-medium text-text-secondary">
              Verification code
              <input
                className="mt-2 w-full rounded-lg border border-border-default bg-surface-1 px-3 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-text-primary"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,8}"
                maxLength={8}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
              />
            </label>
            <button className="w-full rounded-lg bg-accent-primary px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60" disabled={busy || code.length < 6} onClick={verifyEnrollment} type="button">
              {busy ? "Verifying…" : "Verify and enable MFA"}
            </button>
          </div>
        )}
        {error ? <p className="mt-4 text-sm text-danger-text" role="alert">{error}</p> : null}
      </section>
    </main>
  );
}
