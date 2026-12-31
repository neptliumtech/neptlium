const PRODUCTION_API_ENDPOINT = 'https://api.neptlium.com/v1/public/status';
const allowedStates = new Set(['operational', 'degraded', 'unknown']);
const SUCCESS_CACHE_TTL_MS = 15_000;
const FAILURE_CACHE_TTL_MS = 5_000;
let cachedSnapshot;
let inflightSnapshot;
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

export function resolvePublicStatusEndpoint(env = process.env) {
  const configured = env.NEPTLIUM_PUBLIC_STATUS_API_URL?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      const localDevelopment =
        env.NODE_ENV === 'development' &&
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
      const approvedPath = url.pathname === '/v1/public/status';
      const noCredentials = !url.username && !url.password;
      return approvedPath && noCredentials && (url.protocol === 'https:' || localDevelopment)
        ? url.toString()
        : null;
    } catch {
      return null;
    }
  }
  // Preview and local environments never fall back to the production API.
  return env.VERCEL_ENV === 'production' ? PRODUCTION_API_ENDPOINT : null;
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

export async function loadPublicStatus(request = fetch, endpoint = resolvePublicStatusEndpoint()) {
  if (!endpoint) return null;

  const now = Date.now();
  if (cachedSnapshot?.endpoint === endpoint && now < cachedSnapshot.expiresAt)
    return cachedSnapshot.value;
  if (inflightSnapshot?.endpoint === endpoint) return inflightSnapshot.promise;

  const promise = (async () => {
    try {
      const response = await request(endpoint, {
        method: 'GET',
        cache: 'no-store',
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(7_000),
      });
      if (!response.ok) return null;
      return normalizePublicStatus(await response.json());
    } catch {
      return null;
    }
  })();

  inflightSnapshot = { endpoint, promise };
  try {
    const value = await promise;
    cachedSnapshot = {
      endpoint,
      value,
      expiresAt: Date.now() + (value ? SUCCESS_CACHE_TTL_MS : FAILURE_CACHE_TTL_MS),
    };
    return value;
  } finally {
    if (inflightSnapshot?.promise === promise) inflightSnapshot = undefined;
  }
}
