"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@neptlium/ui";
import { createSupabaseBrowserClient } from "@neptlium/lib/supabase/browser";

export function SignOutButton({ className }: { readonly className?: string } = {}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      router.replace('/auth/sign-in');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" className={className} disabled={busy} onClick={signOut}>
      {busy ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}
