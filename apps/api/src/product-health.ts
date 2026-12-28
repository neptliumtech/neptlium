import type { ApiReadiness } from './api-health.js';
import type { Config } from './config.js';

/**
 * Product surfaces whose public HTTP reachability may be probed. Targets are
 * never hard-coded: each surface is probed only when the server-side
 * NEPTLIUM_PRODUCT_HEALTH_TARGETS configuration names an endpoint for it.
 * The Platform API itself is not probed over HTTP; its state comes from the
 * same in-process readiness used by `GET /v1/health`.
 */
export const PROBED_PRODUCTS = [
  { id: 'web', name: 'Public Web' },
  { id: 'capital', name: 'Capital' },
  { id: 'treasury', name: 'Treasury' },
  { id: 'pay', name: 'Pay' },
  { id: 'admin', name: 'Admin' },
  { id: 'docs', name: 'Docs' },
  { id: 'status', name: 'Status' },
] as const;
export type ProbedProductId = (typeof PROBED_PRODUCTS)[number]['id'];
const API_PRODUCT = { id: 'api', name: 'Platform API' } as const;

export const PRODUCT_HEALTH_TTL_MS = 60_000;
export const PRODUCT_PROBE_TIMEOUT_MS = 3_000;
export const API_READINESS_TIMEOUT_MS = 5_000;

export interface ProductHealthTargets {
  /** Validated https endpoints keyed by product id. */
  readonly targets: Readonly<Partial<Record<ProbedProductId, string>>>;
  /** Product ids whose configured entry was rejected; never contains raw configuration text. */
  readonly invalid: readonly string[];
}

function isProbedProductId(value: string): value is ProbedProductId {
  return PROBED_PRODUCTS.some((product) => product.id === value);
}

function validTarget(candidate: unknown): string | null {
  if (typeof candidate !== 'string' || !candidate.trim()) return null;
  try {
    const url = new URL(candidate.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Parses NEPTLIUM_PRODUCT_HEALTH_TARGETS. Accepted forms:
 *   JSON object: {"web":"https://web.example/","docs":"https://docs.example/"}
 *   comma list:  web=https://web.example/,docs=https://docs.example/
 * Product ids: web, capital, treasury, pay, admin, docs, status. Only https
 * URLs without embedded credentials are accepted; `api` is reserved.
 * Invalid entries are rejected (the product then reports `not_configured` with
 * reason `invalid_target`) instead of failing API configuration, because this
 * optional, display-only setting must not take every API route offline.
 */
export function parseProductHealthTargets(value: string | undefined): ProductHealthTargets {
  const raw = value?.trim();
  if (!raw) return { targets: {}, invalid: [] };

  let entries: Array<[string, unknown]>;
  if (raw.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        return { targets: {}, invalid: ['malformed'] };
      entries = Object.entries(parsed as Record<string, unknown>);
    } catch {
      return { targets: {}, invalid: ['malformed'] };
    }
  } else {
    entries = raw
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry): [string, unknown] => {
        const separator = entry.indexOf('=');
        return separator > 0
          ? [entry.slice(0, separator).trim(), entry.slice(separator + 1).trim()]
          : ['malformed', null];
      });
  }

  const targets: Partial<Record<ProbedProductId, string>> = {};
  const invalid = new Set<string>();
  for (const [key, candidate] of entries) {
    const id = key.trim().toLowerCase();
    if (!isProbedProductId(id)) {
      invalid.add(id === 'api' ? 'api' : id === 'malformed' ? 'malformed' : 'unknown_product');
      continue;
    }
    const url = validTarget(candidate);
    if (!url || invalid.has(id) || targets[id] !== undefined) {
      // Missing, non-https, credentialed, or duplicate (ambiguous) entries are rejected.
      invalid.add(id);
      delete targets[id];
      continue;
    }
    targets[id] = url;
  }
  return { targets, invalid: [...invalid] };
}

export class DeadlineExceededError extends Error {
  constructor() {
    super('deadline_exceeded');
    this.name = 'DeadlineExceededError';
  }
}

/**
 * Runs bounded work. The deadline rejects even if the work ignores its abort
 * signal, so a hung dependency can never hold a caller past `timeoutMs`.
 */
export async function withDeadline<T>(
  work: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new DeadlineExceededError());
      controller.abort();
    }, timeoutMs);
  });
  try {
    return await Promise.race([work(controller.signal), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export type ProductHealthState =
  | 'reachable'
  | 'http_error'
  | 'ready'
  | 'degraded'
  | 'unavailable'
  | 'not_configured';
export type ProductHealthFreshness = 'fresh' | 'stale' | 'unavailable';

export interface ProductHealthEntry {
  readonly id: string;
  readonly name: string;
  readonly source: 'http_probe' | 'api_readiness';
  readonly state: ProductHealthState;
  readonly reason: string | null;
  readonly host: string | null;
  readonly http_status: number | null;
  readonly latency_ms: number | null;
  readonly checked_at: string | null;
  readonly freshness: ProductHealthFreshness;
  /** Present only for the Platform API entry. */
  readonly readiness: ApiReadiness | null;
}

export interface ProductHealthSnapshot {
  readonly ttl_seconds: number;
  readonly configured_targets: number;
  readonly invalid_entries: number;
  readonly products: readonly ProductHealthEntry[];
}

export interface ProductHealthReader {
  read(): Promise<ProductHealthSnapshot>;
}

export function productHealthReaderKey(
  config: Pick<Config, 'PRODUCT_HEALTH_TARGETS' | 'SUPABASE_URL' | 'databaseConfigured'>,
): string {
  return JSON.stringify([
    config.PRODUCT_HEALTH_TARGETS,
    config.SUPABASE_URL ?? null,
    config.databaseConfigured,
  ]);
}

let sharedProductHealth: { key: string; reader: ProductHealthReader } | undefined;

/**
 * Reuses one in-process monitor/cache across public Status and the Admin overview.
 * Serverless instances retain their own bounded in-memory cache, as before.
 */
export function getSharedProductHealthReader(
  key: string,
  create: () => ProductHealthReader,
): ProductHealthReader {
  if (sharedProductHealth?.key === key) return sharedProductHealth.reader;
  const reader = create();
  sharedProductHealth = { key, reader };
  return reader;
}

export interface ProductHealthMonitorOptions {
  readonly targets: ProductHealthTargets;
  /** The API's own readiness (shared with `GET /v1/health`). */
  readonly readiness: () => Promise<ApiReadiness>;
  readonly fetch?: typeof fetch;
  readonly now?: () => number;
  readonly ttlMs?: number;
  readonly probeTimeoutMs?: number;
  readonly readinessTimeoutMs?: number;
}

type Observation = Omit<ProductHealthEntry, 'freshness'> & { readonly observedAt: number | null };

function freshness(observation: Observation, at: number, ttlMs: number): ProductHealthFreshness {
  if (observation.observedAt === null) return 'unavailable';
  if (observation.state === 'unavailable' || observation.state === 'not_configured')
    return 'unavailable';
  return at - observation.observedAt <= ttlMs ? 'fresh' : 'stale';
}

/**
 * Server-side product health with an in-memory TTL cache and single-flight
 * refresh. Probes never throw: timeouts and network failures become
 * `unavailable` observations. A cached observation older than the TTL (only
 * returned when a refresh could not complete) is labelled `stale`.
 */
export function createProductHealthMonitor(options: ProductHealthMonitorOptions): ProductHealthReader {
  const request = options.fetch ?? fetch;
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? PRODUCT_HEALTH_TTL_MS;
  const probeTimeoutMs = options.probeTimeoutMs ?? PRODUCT_PROBE_TIMEOUT_MS;
  const readinessTimeoutMs = options.readinessTimeoutMs ?? API_READINESS_TIMEOUT_MS;
  const invalid = new Set(options.targets.invalid);

  let cache: { refreshedAt: number; observations: readonly Observation[] } | undefined;
  let inflight: Promise<void> | undefined;

  async function observeApi(): Promise<Observation> {
    const startedAt = now();
    const base = {
      id: API_PRODUCT.id,
      name: API_PRODUCT.name,
      source: 'api_readiness' as const,
      host: null,
      http_status: null,
    };
    try {
      const readiness = await withDeadline(() => options.readiness(), readinessTimeoutMs);
      const observedAt = now();
      const state: ProductHealthState =
        readiness.database === 'not_configured'
          ? 'not_configured'
          : readiness.database === 'ready' && readiness.governed_financial_storage === 'ready'
            ? 'ready'
            : 'degraded';
      return {
        ...base,
        state,
        reason:
          state === 'not_configured'
            ? 'database_not_configured'
            : state === 'ready'
              ? null
              : readiness.database !== 'ready'
                ? 'database_degraded'
                : 'governed_financial_storage_not_ready',
        latency_ms: Math.max(0, observedAt - startedAt),
        checked_at: new Date(observedAt).toISOString(),
        observedAt,
        readiness,
      };
    } catch (error) {
      const observedAt = now();
      return {
        ...base,
        state: 'unavailable',
        reason: error instanceof DeadlineExceededError ? 'timeout' : 'readiness_unavailable',
        latency_ms: Math.max(0, observedAt - startedAt),
        checked_at: new Date(observedAt).toISOString(),
        observedAt,
        readiness: null,
      };
    }
  }

  async function observeProduct(product: (typeof PROBED_PRODUCTS)[number]): Promise<Observation> {
    const target = options.targets.targets[product.id];
    const base = { id: product.id, name: product.name, source: 'http_probe' as const, readiness: null };
    if (!target)
      return {
        ...base,
        state: 'not_configured',
        reason: invalid.has(product.id) ? 'invalid_target' : 'target_not_configured',
        host: null,
        http_status: null,
        latency_ms: null,
        checked_at: null,
        observedAt: null,
      };

    const host = new URL(target).host;
    const startedAt = now();
    try {
      const response = await withDeadline(
        (signal) =>
          request(target, {
            method: 'GET',
            redirect: 'manual',
            headers: { accept: 'text/html,application/json;q=0.9,*/*;q=0.8' },
            signal,
          }),
        probeTimeoutMs,
      );
      await response.body?.cancel().catch(() => undefined);
      const observedAt = now();
      const reachable = response.status >= 200 && response.status < 400;
      return {
        ...base,
        state: reachable ? 'reachable' : 'http_error',
        reason: reachable ? null : `http_${response.status}`,
        host,
        http_status: response.status,
        latency_ms: Math.max(0, observedAt - startedAt),
        checked_at: new Date(observedAt).toISOString(),
        observedAt,
      };
    } catch (error) {
      const observedAt = now();
      return {
        ...base,
        state: 'unavailable',
        // Exception text is deliberately discarded; it may carry network internals.
        reason: error instanceof DeadlineExceededError ? 'timeout' : 'network_error',
        host,
        http_status: null,
        latency_ms: Math.max(0, observedAt - startedAt),
        checked_at: new Date(observedAt).toISOString(),
        observedAt,
      };
    }
  }

  async function refresh(): Promise<void> {
    const refreshedAt = now();
    const observations = await Promise.all([
      observeApi(),
      ...PROBED_PRODUCTS.map((product) => observeProduct(product)),
    ]);
    cache = { refreshedAt, observations };
  }

  return {
    async read() {
      if (!cache || now() - cache.refreshedAt >= ttlMs) {
        inflight ??= refresh().finally(() => {
          inflight = undefined;
        });
        try {
          await inflight;
        } catch (error) {
          // Fall back to the previous observations (reported as stale) if any exist.
          if (!cache) throw error;
        }
      }
      const current = cache;
      if (!current) throw new Error('product_health_unavailable');
      const at = now();
      return {
        ttl_seconds: Math.round(ttlMs / 1000),
        configured_targets: Object.keys(options.targets.targets).length,
        invalid_entries: options.targets.invalid.length,
        products: current.observations.map(
          (observation): ProductHealthEntry => ({
            id: observation.id,
            name: observation.name,
            source: observation.source,
            state: observation.state,
            reason: observation.reason,
            host: observation.host,
            http_status: observation.http_status,
            latency_ms: observation.latency_ms,
            checked_at: observation.checked_at,
            freshness: freshness(observation, at, ttlMs),
            readiness: observation.readiness,
          }),
        ),
      };
    },
  };
}
