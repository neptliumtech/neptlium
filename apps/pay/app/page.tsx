import { NeptliumMark, NeptliumWordmark } from '@neptlium/ui';
export default function PayEntry() {
  return <main className="pay-shell"><section className="pay-card"><div className="pay-brand"><NeptliumMark size={24} decorative /><NeptliumWordmark width={98} /></div><p className="pay-kicker">Neptlium Pay</p><h1 className="pay-title">Payment link required</h1><p className="pay-copy">Neptlium Pay is an intent-driven public payment surface. Open the secure link supplied with an invoice or payment request.</p><div className="pay-state"><strong>No invoice selected</strong><span>No account, treasury, or administrative session is exposed on this public application.</span></div></section></main>;
}
