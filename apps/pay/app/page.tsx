import { ExperienceBrand, ExperienceHeading } from '@neptlium/ui';

export default function PayEntry() {
  return <main className="pay-shell"><section className="pay-card"><ExperienceBrand className="pay-brand" /><ExperienceHeading title="Payment link required" eyebrow="Neptlium Pay" description="Neptlium Pay is an intent-driven public payment surface. Open the secure link supplied with an invoice or payment request." titleClassName="pay-title" eyebrowClassName="pay-kicker" descriptionClassName="pay-copy" /><div className="pay-state"><strong>No invoice selected</strong><span>No account, treasury, or administrative session is exposed on this public application.</span></div></section></main>;
}
