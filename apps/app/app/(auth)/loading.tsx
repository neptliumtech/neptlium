import { AuthShell } from './components/AuthShell';

export default function AuthLoading() {
  return (
    <AuthShell>
      <div role="status" className="grid gap-4">
        <div className="h-7 w-40 animate-pulse rounded-xs bg-surface-2" />
        <div className="h-4 w-64 max-w-full animate-pulse rounded-xs bg-surface-2" />
        <div className="mt-2 h-11 w-full animate-pulse rounded-xs bg-surface-2" />
        <div className="h-11 w-full animate-pulse rounded-xs bg-surface-2" />
        <span className="sr-only">Loading&hellip;</span>
      </div>
    </AuthShell>
  );
}
