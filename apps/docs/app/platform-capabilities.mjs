const API_ENDPOINT = 'https://api.neptlium.com/v1/platform/capabilities';
const allowedStates = new Set(['available', 'beta', 'planned', 'unavailable']);

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function displayName(id) {
  const segment = id.includes('.') ? id.slice(id.lastIndexOf('.') + 1) : id;
  return segment
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function unavailableCapabilitySnapshot() {
  return { available: false, contractVersion: null, capabilities: [] };
}

/**
 * Normalize only the public capability fields that the API contract actually provides.
 * Unknown states remain Unknown; missing or malformed contracts never become Available.
 */
export function normalizePlatformCapabilities(payload) {
  if (
    !isRecord(payload) ||
    typeof payload.contract_version !== 'string' ||
    !payload.contract_version.trim() ||
    !Array.isArray(payload.capabilities) ||
    payload.capabilities.length === 0
  ) {
    return unavailableCapabilitySnapshot();
  }

  const capabilities = [];
  const seenIds = new Set();
  for (const item of payload.capabilities) {
    if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim() ||
        typeof item.boundary !== 'string' || !item.boundary.trim()) {
      return unavailableCapabilitySnapshot();
    }

    if (seenIds.has(item.id)) return unavailableCapabilitySnapshot();
    seenIds.add(item.id);

    const state = allowedStates.has(item.state) ? item.state : 'unknown';
    capabilities.push({
      id: item.id,
      name: displayName(item.id),
      state,
      boundary: item.boundary,
      evidence: typeof item.evidence === 'string' ? item.evidence : null,
    });
  }

  return {
    available: true,
    contractVersion: payload.contract_version,
    capabilities,
  };
}

export async function loadPlatformCapabilities(request = fetch) {
  try {
    const response = await request(API_ENDPOINT, {
      method: 'GET',
      cache: 'no-store',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) return unavailableCapabilitySnapshot();
    return normalizePlatformCapabilities(await response.json());
  } catch {
    return unavailableCapabilitySnapshot();
  }
}
