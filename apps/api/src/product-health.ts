export type ProductSurfaceState = 'REACHABLE' | 'UNREACHABLE';

export interface ProductSurfaceProbe {
  readonly id: string;
  readonly name: string;
  readonly domain: string;
  readonly state: ProductSurfaceState;
  readonly http_status: number | null;
  readonly latency_ms: number;
  readonly checked_at: string;
  readonly failure_code: 'timeout' | 'network_error' | null;
}

const PRODUCT_SURFACES = [
  { id: 'web', name: 'Public Web', domain: 'neptlium.com', url: 'https://neptlium.com/' },
  { id: 'capital', name: 'Capital', domain: 'app.neptlium.com', url: 'https://app.neptlium.com/' },
  { id: 'pay', name: 'Pay', domain: 'pay.neptlium.com', url: 'https://pay.neptlium.com/' },
  { id: 'treasury', name: 'Treasury', domain: 'treasury.neptlium.com', url: 'https://treasury.neptlium.com/' },
  { id: 'api', name: 'Platform API', domain: 'api.neptlium.com', url: 'https://api.neptlium.com/v1/health' },
  { id: 'admin', name: 'Admin', domain: 'admin.neptlium.com', url: 'https://admin.neptlium.com/' },
  { id: 'docs', name: 'Developer Docs', domain: 'docs.neptlium.com', url: 'https://docs.neptlium.com/' },
  { id: 'status', name: 'Status', domain: 'status.neptlium.com', url: 'https://status.neptlium.com/' },
] as const;

type Fetch = typeof fetch;

async function probe(
  surface: (typeof PRODUCT_SURFACES)[number],
  request: Fetch,
): Promise<ProductSurfaceProbe> {
  const startedAt = Date.now();
  try {
    const response = await request(surface.url, {
      method: 'GET',
      redirect: 'manual',
      headers: { accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
      signal: AbortSignal.timeout(5_000),
    });
    await response.body?.cancel().catch(() => undefined);
    return {
      id: surface.id,
      name: surface.name,
      domain: surface.domain,
      state: response.status >= 200 && response.status < 400 ? 'REACHABLE' : 'UNREACHABLE',
      http_status: response.status,
      latency_ms: Math.max(0, Date.now() - startedAt),
      checked_at: new Date().toISOString(),
      failure_code: null,
    };
  } catch (error) {
    return {
      id: surface.id,
      name: surface.name,
      domain: surface.domain,
      state: 'UNREACHABLE',
      http_status: null,
      latency_ms: Math.max(0, Date.now() - startedAt),
      checked_at: new Date().toISOString(),
      failure_code: error instanceof DOMException && error.name === 'TimeoutError'
        ? 'timeout'
        : 'network_error',
    };
  }
}

/**
 * Checks HTTP reachability only. It does not claim application readiness,
 * provider health, authentication health or financial-service correctness.
 * URLs are fixed constants to prevent user-controlled server-side requests.
 */
export async function probeProductSurfaces(request: Fetch = fetch): Promise<ProductSurfaceProbe[]> {
  return Promise.all(PRODUCT_SURFACES.map((surface) => probe(surface, request)));
}
