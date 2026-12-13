import { AuthShell } from '../components/AuthShell';

export const dynamic = 'force-dynamic';

export default function AuthUnavailablePage() {
  return (
    <AuthShell>
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-text-primary">
          Account access is temporarily unavailable
        </h1>
        <p className="leading-6 text-text-secondary">
          Try refreshing this page in a few minutes.
        </p>
      </div>
    </AuthShell>
  );
}
