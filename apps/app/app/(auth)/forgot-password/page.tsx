import { Suspense } from 'react';
import { AuthShell } from '../components/AuthShell';
import { PasswordRecoveryEntry, PasswordRecoveryRequestForm } from '../components/PasswordRecoveryForms';

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={<PasswordRecoveryRequestForm linkInvalid={false} />}>
        <PasswordRecoveryEntry />
      </Suspense>
    </AuthShell>
  );
}
