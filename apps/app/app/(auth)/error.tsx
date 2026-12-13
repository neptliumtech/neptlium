'use client';

import { CircleAlert } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { AuthShell } from './components/AuthShell';
import { EntryHeading } from './components/EntryHeading';

export interface AuthErrorProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

export default function AuthError({ reset }: AuthErrorProps) {
  return (
    <AuthShell>
      <EntryHeading
        title="We couldn’t complete this request"
        icon={<CircleAlert className="size-5" />}
      >
        Something interrupted this page. Try again, or return to sign in.
      </EntryHeading>
      <div className="wx-entry-form">
        <Button type="button" size="lg" className="w-full" onClick={() => reset()}>
          Try again
        </Button>
        <Button href="/auth/sign-in" variant="outline" size="lg" className="w-full">
          Return to sign in
        </Button>
      </div>
    </AuthShell>
  );
}
