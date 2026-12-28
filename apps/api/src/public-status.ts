import type { ProductHealthEntry, ProductHealthSnapshot } from './product-health.js';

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

export type PublicServiceState = 'operational' | 'degraded' | 'unknown';
export interface PublicServiceStatus {
  readonly id: (typeof PUBLIC_STATUS_SERVICES)[number]['id'];
  readonly name: string;
  readonly status: PublicServiceState;
  readonly checked_at: string | null;
}
export interface PublicStatusSnapshot {
  readonly generated_at: string;
  readonly overall: PublicServiceState;
  readonly services: readonly PublicServiceStatus[];
}

function validTimestamp(value: string | null): string | null {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString()
    : null;
}

function publicState(
  entry: ProductHealthEntry | undefined,
  generatedAtMs: number,
  ttlMs: number,
): PublicServiceState {
  const checkedAt = validTimestamp(entry?.checked_at ?? null);
  if (!entry || entry.freshness !== 'fresh' || !checkedAt || ttlMs <= 0) return 'unknown';
  const ageMs = generatedAtMs - Date.parse(checkedAt);
  if (ageMs < 0 || ageMs > ttlMs) return 'unknown';
  if (entry.state === 'reachable') return 'operational';
  if (entry.state === 'http_error') return 'degraded';
  return 'unknown';
}

/**
 * Projects private product-health observations into a strict public allowlist.
 * Hostnames, HTTP codes, latency, reasons, readiness and provider details are
 * intentionally discarded. Stale and unsupported signals remain Unknown.
 */
export function buildPublicStatusSnapshot(
  snapshot: ProductHealthSnapshot,
  now: () => Date = () => new Date(),
): PublicStatusSnapshot {
  const generatedAt = now().toISOString();
  const ttlMs = Number.isInteger(snapshot?.ttl_seconds) && snapshot.ttl_seconds > 0
    ? snapshot.ttl_seconds * 1000
    : 0;
  const byId = new Map<string, ProductHealthEntry>();
  const ambiguous = new Set<string>();
  const entries = Array.isArray(snapshot?.products) ? snapshot.products : [];
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string') continue;
    if (byId.has(entry.id)) {
      byId.delete(entry.id);
      ambiguous.add(entry.id);
      continue;
    }
    if (!ambiguous.has(entry.id)) byId.set(entry.id, entry);
  }

  const services: PublicServiceStatus[] = PUBLIC_STATUS_SERVICES.map((service) => {
    if (service.id === 'api') {
      // This route has completed successfully; expose no internal API readiness details.
      return { id: service.id, name: service.name, status: 'operational', checked_at: generatedAt };
    }
    const entry = service.probeId && !ambiguous.has(service.probeId)
      ? byId.get(service.probeId)
      : undefined;
    const status = publicState(entry, Date.parse(generatedAt), ttlMs);
    return {
      id: service.id,
      name: service.name,
      status,
      checked_at: status === 'unknown' ? null : validTimestamp(entry?.checked_at ?? null),
    };
  });

  const overall: PublicServiceState = services.some((service) => service.status === 'degraded')
    ? 'degraded'
    : services.every((service) => service.status === 'operational')
      ? 'operational'
      : 'unknown';

  return { generated_at: generatedAt, overall, services };
}
