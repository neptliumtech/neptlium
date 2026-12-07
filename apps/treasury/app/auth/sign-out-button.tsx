'use client';

import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { createSupabaseBrowserClient } from '@neptlium/lib/supabase/browser';

export function SignOutButton() {
  const router = useRouter();
  return <button className="treasury-sign-out" type="button" onClick={async () => {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace('/auth/sign-in');
    router.refresh();
  }}><LogOut className="size-4" aria-hidden="true" />Sign out</button>;
}
