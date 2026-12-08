import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SettingsShell, TruthfulUnavailable } from '@/components/settings/SettingsShell';

export default function PaymentMethodSettingsPage() {
  return (
    <SettingsShell
      title="Payment methods"
      description="Payment methods saved for adding funds to your personal Capital account."
    >
      <TruthfulUnavailable
        title="No payment methods are available"
        detail="You can’t save a card or bank account to Neptlium yet, and nothing is charged from this page."
      >
        <Link className="op-inline-link" href="/dashboard/deposit">
          See ways to add funds <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </TruthfulUnavailable>
    </SettingsShell>
  );
}
