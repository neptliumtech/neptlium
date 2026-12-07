/** Customer wording for recorded sign-in history events. Unknown types are shown as recorded, never upgraded. */
const labels: Record<string, string> = {
  login: 'Signed in',
  logout: 'Signed out',
  signup: 'Account created',
  password_reset_requested: 'Password reset requested',
  password_updated: 'Password changed',
  mfa_enrolled: 'Two-step verification added',
  mfa_verified: 'Two-step verification used',
  mfa_unenrolled: 'Two-step verification removed',
  sessions_revoked: 'Signed out of other sessions',
};

export function securityEventLabel(eventType: string): string {
  const known = labels[eventType];
  if (known) return known;
  const words = eventType.replaceAll('_', ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Security event';
}
