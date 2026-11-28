import { supabaseServerHeaders } from './supabase-server-headers.js';
import { ApiError } from './errors.js';
import { createHash } from 'node:crypto';
export interface RateLimiter {
  consume(
    key: string,
    limit: number,
    windowMs: number,
    now?: number,
  ): Promise<{ remaining: number; resetAt: number }>;
}
export class MemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();
  async consume(key: string, limit: number, windowMs: number, now = Date.now()) {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > limit)
      throw new ApiError(429, 'rate_limited', 'Request rate limit exceeded', {
        retry_after_seconds: Math.ceil((bucket.resetAt - now) / 1000),
      });
    return { remaining: limit - bucket.count, resetAt: bucket.resetAt };
  }
}

export class RateLimitUnavailableError extends ApiError {
  constructor(
    public readonly failure: 'transport' | 'timeout' | 'upstream_status' | 'invalid_response',
    public readonly upstreamStatus?: number,
  ) {
    super(503, 'rate_limit_unavailable', 'Request rate limiting is unavailable');
  }
}

type Fetch = typeof fetch;

/** Distributed fixed-window limiter backed by the service-role-only Supabase RPC. */
export class SupabaseRateLimiter implements RateLimiter {
  constructor(
    private readonly url: string,
    private readonly serviceRoleKey: string,
    private readonly request: Fetch = fetch,
  ) {
    if (!url || !serviceRoleKey) throw new Error('Distributed rate limiter requires server credentials');
  }

  async consume(key: string, limit: number, windowMs: number) {
    const opaqueKey = createHash('sha256').update(key).digest('hex');
    let response: Response;
    try {
      response = await this.request(`${this.url}/rest/v1/rpc/consume_api_rate_limit`, {
        method: 'POST',
        headers: {
          ...supabaseServerHeaders(this.serviceRoleKey),
          'content-type': 'application/json',
        },
        body: JSON.stringify({ p_key: opaqueKey, p_limit: limit, p_window_ms: windowMs }),
        signal: AbortSignal.timeout(3_000),
      });
    } catch (error) {
      throw new RateLimitUnavailableError(
        error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'transport',
      );
    }
    if (!response.ok) throw new RateLimitUnavailableError('upstream_status', response.status);
    const rows: unknown = await response.json().catch(() => undefined);
    const row = Array.isArray(rows) && rows.length === 1 ? rows[0] : undefined;
    const resetAt = typeof row?.reset_at === 'string' ? Date.parse(row.reset_at) : NaN;
    if (
      typeof row?.allowed !== 'boolean' ||
      typeof row.remaining !== 'number' ||
      !Number.isInteger(row.remaining) ||
      row.remaining < 0 ||
      row.remaining >= limit ||
      (!row.allowed && row.remaining !== 0) ||
      !Number.isFinite(resetAt)
    ) {
      throw new RateLimitUnavailableError('invalid_response');
    }
    if (!row.allowed)
      throw new ApiError(429, 'rate_limited', 'Request rate limit exceeded', {
        retry_after_seconds: Math.max(1, Math.ceil((resetAt - Date.now()) / 1000)),
      });
    return { remaining: row.remaining, resetAt };
  }
}
