// Navigation context only: a valid destination never grants organization authority.
const defaultDestination = '/dashboard';
const treasuryDestinations = new Set([
  defaultDestination,
  '/dashboard/treasury',
  '/dashboard/investments',
  '/dashboard/allocations',
  '/dashboard/operations',
  '/dashboard/authority',
  '/dashboard/records',
  '/onboarding',
]);

/** Treasury currently has no query-driven dashboard views or nested setup routes. */
export function resolveTreasuryReturnDestination(values: readonly string[]): string {
  if (values.length !== 1) return defaultDestination;
  return treasuryDestinations.has(values[0]) ? values[0] : defaultDestination;
}
