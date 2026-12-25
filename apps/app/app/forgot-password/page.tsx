import { AuthShell } from '../(auth)/components/AuthShell';
import { PasswordRecoveryRequestForm } from '../(auth)/components/PasswordRecoveryForms';

// Resolve recovery context before rendering the form. Keeping this route outside
// the auth loading boundary avoids streaming a second shell around the same form.
export default async function ForgotPasswordPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell>
      <PasswordRecoveryRequestForm linkInvalid={error === 'recovery_link_invalid'} />
    </AuthShell>
  );
}
