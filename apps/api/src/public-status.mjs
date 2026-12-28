export const PUBLIC_STATUS_SERVICES = [
  { id: 'website', name: 'Neptlium Website', probeId: 'web' },
  { id: 'capital', name: 'Neptlium Capital', probeId: 'capital' },
  { id: 'treasury', name: 'Neptlium Treasury', probeId: 'treasury' },
  { id: 'api', name: 'Neptlium API', probeId: null },
  { id: 'pay', name: 'Neptlium Pay', probeId: 'pay' },
  { id: 'provider_ingress', name: 'Provider Ingress', probeId: null },
  { id: 'notifications', name: 'Notifications', probeId: null },
  { id: 'documents', name: 'Documents', probeId: 'docs' },
] as const;

const publicStates = new Set(['operational', 'degraded', 'unknown']);

function validTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString()
    : null;
}

function publicState(entry) {
  if (!entry || entry.freshness !== 'fresh' || !validTimestamp(entry.checked_at))
    return 'unknown';
  if (entry.state === 'reachable') return 'operational';
  if (entry.state === 'http_error') return 'degraded';
  return 'unknown';
}

/**
 * Projects private product-health observations into a strict public allowlist.
 * Hostnames, HTTP codes, latency, reasons, readiness and provider details are
 * intentionally discarded. Stale and unsupported signals remain Unknown.
 */
export function buildPublicStatusSnapshot(snapshot, now = () => new Date()) {
  const generatedAt = now().toISOString();
  const entries = Array.isArray(snapshot?.products) ? snapshot.products : [];
  const byId = new Map(entries.map((entry) => [entry.id, entry]));

  const services = PUBLIC_STATUS_SERVICES.map((service) => {
    if (service.id === 'api') {
      // The public status endpoint itself has completed successfully at this point.
      return { id: service.id, name: service.name, status: 'operational', checked_at: generatedAt };
    }
    const entry = service.probeId ? byId.get(service.probeId) : null;
    const status = publicState(entry);
    return {
      id: service.id,
      name: service.name,
      status,
      checked_at: status === 'unknown' ? null : validTimestamp(entry.checked_at),
    };
  });

  const overall = services.some((service) => service.status === 'degraded')
    ? 'degraded'
    : services.every((service) => service.status === 'operational')
      ? 'operational'
      : 'unknown';

  return { generated_at: generatedAt, overall, services };
}
