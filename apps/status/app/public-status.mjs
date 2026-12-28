const API_ENDPOINT = 'https://api.neptlium.com/v1/public/status';
const allowedStates = new Set(['operational', 'degraded', 'unknown']);
const serviceDefinitions = [
  { id: 'website', name: 'Neptlium Website' },
  { id: 'capital', name: 'Neptlium Capital' },
  { id: 'treasury', name: 'Neptlium Treasury' },
  { id: 'api', name: 'Neptlium API' },
  { id: 'pay', name: 'Neptlium Pay' },
  { id: 'provider_ingress', name: 'Provider Ingress' },
  { id: 'notifications', name: 'Notifications' },
  { id: 'documents', name: 'Documents' },
];

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function timestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? new Date(value).toISOString()
    : null;
}

/** Accept only the public allowlist; missing, stale and malformed values stay Unknown. */
export function normalizePublicStatus(payload) {
  const generatedAt = timestamp(payload?.generated_at);
  if (!isRecord(payload) || !generatedAt || !Array.isArray(payload.services) || payload.services.length > 32)
    return null;

  const generatedAtMs = Date.parse(generatedAt);
  const entries = new Map();
  for (const entry of payload.services) {
    if (!isRecord(entry) || typeof entry.id !== 'string') continue;
    if (entries.has(entry.id)) return null;
    entries.set(entry.id, entry);
  }

  const services = serviceDefinitions.map((definition) => {
    const entry = entries.get(definition.id);
    const status = allowedStates.has(entry?.status) ? entry.status : 'unknown';
    const checkedAt = status === 'unknown' ? null : timestamp(entry?.checked_at);
    const ageMs = checkedAt ? generatedAtMs - Date.parse(checkedAt) : Number.POSITIVE_INFINITY;
    const fresh = ageMs >= 0 && ageMs <= 60_000;
    return {
      id: definition.id,
      name: definition.name,
      status: checkedAt && fresh ? status : 'unknown',
      checked_at: checkedAt && fresh ? checkedAt : null,
    };
  });

  const overall = services.some((service) => service.status === 'degraded')
    ? 'degraded'
    : services.every((service) => service.status === 'operational')
      ? 'operational'
      : 'unknown';

  return { generated_at: generatedAt, overall, services };
}

export async function loadPublicStatus(request = fetch) {
  try {
    const response = await request(API_ENDPOINT, {
      method: 'GET',
      cache: 'no-store',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return null;
    return normalizePublicStatus(await response.json());
  } catch {
    return null;
  }
}
