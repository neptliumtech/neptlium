import Link from 'next/link';
import { ArrowRight, Coins } from 'lucide-react';
import { requireProvisionedUser } from '@/lib/auth';
import { getFundingCapabilities } from '@/lib/api/financial';
import {
  SectionHeading,
  TextFigure,
  UnknownFigure,
  WealthFigure,
  WealthPageHeader,
  WealthStrip,
} from '@/components/product/WealthLayout';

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
    <div className="wx-page">
      <WealthPageHeader
        back={{ href: '/dashboard/capital', label: 'Capital' }}
        title="Add funds"
        description="Fund your Capital account with a supported digital asset."
      />
      <WealthStrip
        label="Funding availability"
        note={enabledCount === undefined ? availability : null}
      >
        <WealthFigure label="Digital asset methods">
          {enabledCount === undefined ? (
            <UnknownFigure label="Digital asset methods" />
          ) : (
            <TextFigure>{enabledCount} available</TextFigure>
          )}
        </WealthFigure>
        <WealthFigure label="Bank and card">
          <TextFigure>Not offered</TextFigure>
        </WealthFigure>
      </WealthStrip>
      <div className="wx-grid">
        <section className="op-panel wx-panel" aria-labelledby="deposit-methods-title">
          <SectionHeading label="Funding" title="Funding methods" id="deposit-methods-title" />
          <Link className="wx-method" href="/dashboard/deposit/crypto">
            <Coins size={20} aria-hidden="true" />
            <span>
              <strong>Digital assets</strong>
              <small>{availability}</small>
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <p className="wx-panel-note">
            {enabledCount ? 'Choose an asset and network to get deposit instructions.' : 'You can review digital asset funding, but no address is issued until a method is available.'}
          </p>
        </section>
        <section className="op-panel wx-panel" aria-labelledby="deposit-safeguards-title">
          <SectionHeading label="Safeguards" title="Before you fund" id="deposit-safeguards-title" />
          <dl className="wx-list">
            <div>
              <dt>Availability</dt>
              <dd>Funds become available after verification and reconciliation.</dd>
            </div>
            <div>
              <dt>Methods</dt>
              <dd>Bank and card funding are not available for Capital accounts.</dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>Send only the asset and network shown in your deposit instructions.</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
