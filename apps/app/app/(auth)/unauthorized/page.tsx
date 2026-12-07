import { Lock } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { SignOutButton } from '@/components/security/SignOutButton';
import { AuthShell } from '../components/AuthShell';
import { EntryHeading } from '../components/EntryHeading';

export default function UnauthorizedPage() {
  return (
    <AuthShell>
      <EntryHeading title="Access restricted" icon={<Lock className="size-5" />}>
        Your account does not have permission to open this area.
      </EntryHeading>
      <div className="wx-entry-form">
        <Button href="/dashboard" size="lg" className="w-full">
          Return to Overview
        </Button>
        <SignOutButton className="h-11 w-full" />
      </div>
    </AuthShell>
  );
}
