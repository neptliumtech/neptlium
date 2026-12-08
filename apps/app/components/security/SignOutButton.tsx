"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@neptlium/ui";
import { createSupabaseBrowserClient } from "@neptlium/lib/supabase/browser";

export function SignOutButton({ className }: { readonly className?: string } = {}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      router.replace('/auth/sign-in');
      router.refresh();
    } catch {
      setError('We could not confirm sign-out. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" className={className} loading={busy} onClick={signOut}>
        {busy ? 'Signing out…' : 'Sign out'}
      </Button>
      {error ? <p role="alert" className="my-2 text-sm text-danger">{error}</p> : null}
    </>
  );
}
