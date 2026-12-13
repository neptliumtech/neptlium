import { Clock } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { AuthShell } from '../components/AuthShell';
import { EntryHeading } from '../components/EntryHeading';
import { accountEntryHref, resolveReturnDestination, type ReturnSearchParams } from '../auth-utils';

export default async function SessionExpiredPage({
  searchParams,
}: {
  readonly searchParams: Promise<ReturnSearchParams>;
}) {
  const destination = resolveReturnDestination(await searchParams);

  return (
    <AuthShell>
      <EntryHeading title="Session expired" icon={<Clock className="size-5" />}>
        For your security, you were signed out. Sign in again to continue where you left off.
      </EntryHeading>
      <Button href={accountEntryHref('sign-in', destination)} size="lg" className="w-full">
        Sign in
      </Button>
    </AuthShell>
  );
}
