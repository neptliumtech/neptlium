import capitalEnrollment from '@neptlium/config/capital-enrollment';
import { redirect } from 'next/navigation';
import { Button } from '@neptlium/ui';
import { requireUser } from '@/lib/auth';
import { ApiClientError } from '@/lib/api/client';
import { getCurrentProfile } from '@/lib/auth/session';
import { getOnboardingReturnPath } from '@/lib/auth/return-context';
import { OnboardingWizard } from './OnboardingWizard';
import { OnboardingShell } from './components/OnboardingShell';
import { EntryHeading } from '../(auth)/components/EntryHeading';

export default async function OnboardingPage() {
  const user = await requireUser();
  const returnTo = await getOnboardingReturnPath();
  let profile;
  try {
    profile = await getCurrentProfile(user);
  } catch (error) {
    if (!(error instanceof ApiClientError) || error.status < 500) throw error;
    return (
      <OnboardingShell>
        <EntryHeading title="Wealth setup is unavailable">
          We couldn’t check your Wealth profile. Try again in a moment or return to your dashboard.
        </EntryHeading>
        <div className="wx-entry-form">
          <Button
            href={'/onboarding?next=' + encodeURIComponent(returnTo)}
            size="lg"
            className="w-full"
          >
            Try again
          </Button>
          <Button href="/dashboard" variant="outline" size="lg" className="w-full">
            Back to dashboard
          </Button>
        </div>
      </OnboardingShell>
    );
  }
  if (profile?.provisionedAt) redirect(returnTo);

  if (!capitalEnrollment.open) {
    return (
      <OnboardingShell>
        <EntryHeading title="Wealth setup is paused">{capitalEnrollment.message}</EntryHeading>
        <Button href="https://neptlium.com/contact" variant="outline" size="lg">
          Contact Neptlium
        </Button>
      </OnboardingShell>
    );
  }

  return <OnboardingWizard email={user.email ?? 'Verified account'} returnTo={returnTo} />;
}
