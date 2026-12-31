import { loadPublicStatus } from './public-status.mjs';

export const dynamic = 'force-dynamic';

const services = [
  { id: 'website', name: 'Neptlium Website' },
  { id: 'capital', name: 'Neptlium Capital' },
  { id: 'treasury', name: 'Neptlium Treasury' },
  { id: 'api', name: 'Neptlium API' },
  { id: 'pay', name: 'Neptlium Pay' },
  { id: 'provider_ingress', name: 'Provider Ingress' },
  { id: 'notifications', name: 'Notifications' },
  { id: 'documents', name: 'Documents' },
] as const;

function stateLabel(state: string, serviceId?: string) {
  if (state === 'operational' && serviceId === 'api') return 'Reachable';
  if (state === 'operational') return 'Operational';
  if (state === 'degraded') return 'Degraded';
  return 'Unknown';
}

function formatTimestamp(value: string | null | undefined) {
  if (!value) return null;
  return `${new Date(value).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC`;
}

export default async function StatusPage() {
  const snapshot = await loadPublicStatus();
  const statusById = new Map(snapshot?.services.map((service) => [service.id, service] as const) ?? []);
  const overall = snapshot?.overall ?? 'unknown';

  return (
    <main className="status-shell">
      <header className="status-header">
        <div className="status-brand">NEPTLIUM</div>
        <p className="status-eyebrow">SERVICE INFORMATION</p>
        <h1 className="status-title">Neptlium Status</h1>
        <p className="status-copy">
          Public service availability based on current, read-only observations. Unsupported,
          missing or stale signals remain Unknown. Deployment state does not establish service
          availability, provider health or financial capability.
        </p>
      </header>

      <section className="status-overall" aria-labelledby="overall-heading">
        <div>
          <span className="status-overline" id="overall-heading">Overall service state</span>
          <strong className={`status-overall-value status-state-${overall}`}>
            {overall === 'unknown' && !snapshot ? 'Status data unavailable' : stateLabel(overall)}
          </strong>
        </div>
        <span className="status-updated">
          {snapshot ? `Snapshot · ${formatTimestamp(snapshot.generated_at)}` : 'Public status source unavailable'}
        </span>
      </section>

      <section className="status-section" aria-labelledby="services-heading">
        <div className="status-section-heading">
          <div>
            <p className="status-eyebrow">LIVE SERVICE SIGNALS</p>
            <h2 id="services-heading">Services</h2>
          </div>
          <span className="status-count">8 public categories</span>
        </div>
        <div className="status-list">
          {services.map((service) => {
            const item = statusById.get(service.id);
            const state = item?.status ?? 'unknown';
            return (
              <div className="status-row" key={service.id}>
                <strong>{service.name}</strong>
                <div className="status-row-meta">
                  <span className={`status-state status-state-${state}`}>
                    <span className="status-indicator" aria-hidden="true" />
                    {stateLabel(state, service.id)}
                  </span>
                  {item?.checked_at ? (
                    <time dateTime={item.checked_at}>{formatTimestamp(item.checked_at)}</time>
                  ) : (
                    <span className="status-no-signal">No current public signal</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="status-footnote">
          A reachable application endpoint indicates HTTP reachability only. It does not prove
          provider readiness, transaction execution, settlement, reconciliation or available funds.
        </p>
      </section>

      <section className="status-section" aria-labelledby="incidents-heading">
        <div className="status-section-heading">
          <div>
            <p className="status-eyebrow">SERVICE COMMUNICATIONS</p>
            <h2 id="incidents-heading">Incidents</h2>
          </div>
        </div>
        <div className="status-empty">
          <strong>No incident history is published yet.</strong>
          Incident publication will be introduced through a separately authorized operator
          workflow with durable records, role checks and audit history.
        </div>
      </section>

      <section className="status-section" aria-labelledby="maintenance-heading">
        <div className="status-section-heading">
          <div>
            <p className="status-eyebrow">PLANNED WORK</p>
            <h2 id="maintenance-heading">Scheduled maintenance</h2>
          </div>
        </div>
        <div className="status-empty">
          <strong>No maintenance schedule is published.</strong>
          This does not imply that no internal maintenance exists.
        </div>
      </section>

      <footer className="status-footer">
        <span>NEPTLIUM</span>
        <span>Evidence before assertion.</span>
      </footer>
    </main>
  );
}
