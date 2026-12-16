import Link from 'next/link';
import { ArrowLeft, ArrowRight, Coins, ShieldCheck } from 'lucide-react';
import { requireProvisionedUser } from '@/lib/auth';
import { getFundingCapabilities } from '@/lib/api/financial';

export default async function DepositRoute() {
  await requireProvisionedUser();
  const capabilityResult = await getFundingCapabilities().catch(() => null);
  const enabledCount = capabilityResult?.capabilities.filter(
    (capability) => capability.state === 'ENABLED',
  ).length;
  const availability =
    enabledCount === undefined
      ? 'We couldn’t check funding availability.'
      : enabledCount === 0
        ? 'There are no deposit methods available for this account right now.'
        : `${enabledCount} deposit method${enabledCount === 1 ? '' : 's'} available.`;

  return (
    <div className="deposit-experience">
      <header className="deposit-header">
        <Link className="deposit-back-link" href="/dashboard/capital">
          <ArrowLeft size={15} aria-hidden="true" /> Capital
        </Link>
        <h1>Add funds</h1>
        <p>Fund your Capital account with a supported digital asset.</p>
      </header>
      <section className="deposit-method-grid" aria-label="Funding methods">
        <Link className="deposit-method-card" href="/dashboard/deposit/crypto">
          <div className="deposit-method-icon"><Coins size={22} aria-hidden="true" /></div>
          <div>
            <h2>Digital assets</h2>
            <p>{availability}</p>
          </div>
          <div className="deposit-method-footer">
            <strong>
              {enabledCount ? 'Choose an asset and network' : 'View digital asset funding'}
              <ArrowRight size={15} aria-hidden="true" />
            </strong>
          </div>
        </Link>
        <article className="deposit-method-card" aria-label="Buy crypto, unavailable">
          <div className="deposit-method-icon"><Coins size={22} aria-hidden="true" /></div>
          <div><h2>Buy crypto</h2><p>Purchase USDC on Base through a payment provider and send it to your verified deposit address.</p></div>
          <div className="deposit-method-footer"><strong>Not available yet</strong></div>
        </article>
      </section>
      <section className="deposit-trust-panel" aria-label="Funding safeguards">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Funds become available after verification and reconciliation.</strong>
          <p>Bank and card funding are not available for Capital accounts.</p>
        </div>
      </section>
    </div>
  );
}
