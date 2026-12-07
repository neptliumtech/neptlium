import { ProductStateMessage } from '@/components/product/ProductState';
import { SettingsShell } from '@/components/settings/SettingsShell';
import { membershipTiers } from '@/lib/membership/catalog';

const boundaries = [
  ['No custody or execution', 'Membership does not provide custody, investment execution or returns.'],
  ['Eligibility is separate', 'Investment eligibility is assessed separately from membership.'],
] as const;

// Information only. No server-owned membership state or billing exists, so this page reads no
// account data, starts no purchase and takes no payment.
export default function MembershipPage() {
  return (
    <SettingsShell
      title="Membership"
      description="Annual membership tiers for Neptlium Wealth, shown for information only."
    >
      <section className="op-panel" aria-labelledby="membership-status-heading">
        <div className="op-section-heading">
          <div>
            <span>Your account</span>
            <h2 id="membership-status-heading">Current membership</h2>
          </div>
        </div>
        <ProductStateMessage state="UNAVAILABLE" title="Membership status not available">
          Neptlium does not yet record a membership tier for accounts, so no tier is shown or
          assumed for yours.
        </ProductStateMessage>
      </section>
      <section className="op-panel" aria-labelledby="membership-tiers-heading">
        <div className="op-section-heading">
          <div>
            <span>Annual membership</span>
            <h2 id="membership-tiers-heading">Membership tiers</h2>
          </div>
        </div>
        <p id="membership-availability" className="wx-tiers-note">
          Prices are annual, in USD. Membership is not yet available to purchase, and no payment is
          taken.
        </p>
        <ul className="wx-tiers">
          {membershipTiers.map((tier) => (
            <li key={tier.id} className="wx-tier">
              <h3>{tier.name}</h3>
              <p>
                <strong>{tier.price}</strong>
                <span>{tier.period}</span>
              </p>
              <button
                type="button"
                className="op-button"
                disabled
                aria-describedby="membership-availability"
              >
                <span className="sr-only">{tier.name}: </span>Not available yet
              </button>
            </li>
          ))}
        </ul>
        <p className="op-footnote wx-tiers-footnote">Tier benefits are not listed here yet.</p>
      </section>
      <section className="op-panel" aria-labelledby="membership-boundaries-heading">
        <div className="op-section-heading">
          <div>
            <span>What membership means</span>
            <h2 id="membership-boundaries-heading">Membership is not an investment service</h2>
          </div>
        </div>
        <div className="op-row-list">
          {boundaries.map(([title, body]) => (
            <div key={title} className="op-data-row">
              <span>
                <strong>{title}</strong>
                <small>{body}</small>
              </span>
            </div>
          ))}
        </div>
      </section>
    </SettingsShell>
  );
}
