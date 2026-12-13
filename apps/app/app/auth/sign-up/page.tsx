import { AuthShell } from '@/app/(auth)/components/AuthShell';
import { SupabaseAuthForm } from '@/app/(auth)/components/SupabaseAuthForm';
import {
  entryNotice,
  resolveReturnDestination,
  type ReturnSearchParams,
} from '@/app/(auth)/auth-utils';

export default async function SignUpPage({
  searchParams,
}: {
  readonly searchParams: Promise<ReturnSearchParams>;
}) {
  const params = await searchParams;
  return (
    <AuthShell>
      <SupabaseAuthForm
        mode="sign-up"
        returnTo={resolveReturnDestination(params)}
        notice={entryNotice(params)}
      />
    </AuthShell>
  );
}
