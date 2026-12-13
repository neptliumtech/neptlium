import { CheckCircle2 } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { AuthShell } from '../components/AuthShell';
import { EntryHeading } from '../components/EntryHeading';

export default function PasswordUpdatedPage() {
  return (
    <AuthShell>
      <EntryHeading title="Password updated" icon={<CheckCircle2 className="size-5" />}>
        Your Neptlium account password has changed and other sessions were signed out. Sign in with
        your new password, then review account security.
      </EntryHeading>
      <Button href="/auth/sign-in" size="lg" className="w-full">
        Sign in
      </Button>
    </AuthShell>
  );
}
