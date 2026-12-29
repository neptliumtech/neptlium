import { ExperienceBrand, ExperienceHeading } from '@neptlium/ui';

export default function PayEntry() {
  return (
    <main className="pay-shell">
      <section className="pay-card">
        <ExperienceBrand className="pay-brand" />
        <ExperienceHeading
          title="Payment link required"
          eyebrow="Neptlium Pay"
          description="Open the secure link supplied with your invoice or payment request."
          titleClassName="pay-title"
          eyebrowClassName="pay-kicker"
          descriptionClassName="pay-copy"
        />
        <div className="pay-state">
          <strong>No invoice selected</strong>
          <span>No payment details are available without a secure link.</span>
        </div>
        <div className="pay-recovery">
          <p className="pay-copy">If you expected a payment request, ask the sender to resend the secure link.</p>
          <a className="pay-recovery-link" href="https://www.neptlium.com/" referrerPolicy="no-referrer">
            Visit the Neptlium website
          </a>
        </div>
      </section>
    </main>
  );
}
