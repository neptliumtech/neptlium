import Link from 'next/link';
import { CircleAlert } from 'lucide-react';
import { Button } from '@neptlium/ui';
import { AuthShell } from '../components/AuthShell';
import { EntryHeading } from '../components/EntryHeading';

export default function AuthErrorPage() {
  return (
    <AuthShell>
      <EntryHeading
        title="We couldn’t complete this request"
        icon={<CircleAlert className="size-5" />}
      >
        The link may be invalid or expired. Sign in, or request a new link.
      </EntryHeading>
      <Button href="/auth/sign-in" size="lg" className="w-full">
        Return to sign in
      </Button>
      <p className="wx-entry-switch">
        <span>Resetting your password?</span>
        <Link href="/reset-password" className="wx-entry-link">
          Request a new link
        </Link>
      </p>
    </AuthShell>
  );
}
