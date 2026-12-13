import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { loadConfig, type Config } from './config.js';
import { ApiError } from './errors.js';
import { SupabaseFinancialOperations } from './financial-operations.js';
import { processStoredWebhook, SupabaseFencedWebhookStore } from './webhook-assurance.js';
import { verifyStripeSignedObject } from './stripe-webhook.js';

type Fetch = typeof fetch;

/** Thin (v2) event notifications are a separate inbox namespace from snapshot (v1) events. */
export const STRIPE_THIN_PROVIDER = 'stripe_v2' as const;
/** Pinned per Stripe's retrieve-event reference; v2 requests must name a version. */
export const STRIPE_V2_API_VERSION = '2026-11-18.endive';

export interface StripeThinNotification {
  id: string;
  type: string;
  created: string;
  environment: 'test' | 'live';
}

const EVENT_ID = /^evt_[A-Za-z0-9_]{1,196}$/;
const MAX_BODY = 1_048_576;

function isoTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function relatedObjectValid(value: unknown) {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  const related = value as Record<string, unknown>;
  // The URL is never fetched by this boundary; it is still constrained to a Stripe API path.
  return (
    typeof related.id === 'string' &&
    related.id.length > 0 &&
    related.id.length <= 255 &&
    typeof related.type === 'string' &&
    related.type.length > 0 &&
    related.type.length <= 200 &&
    typeof related.url === 'string' &&
    /^\/v[12]\/[A-Za-z0-9_./-]{1,500}$/.test(related.url)
  );
}

export function parseStripeThinNotification(value: Record<string, unknown>): StripeThinNotification {
  if (
    value.object !== 'v2.core.event' ||
    typeof value.id !== 'string' ||
    !EVENT_ID.test(value.id) ||
    typeof value.type !== 'string' ||
    !value.type ||
    value.type.length > 200 ||
    typeof value.livemode !== 'boolean' ||
    !isoTimestamp(value.created) ||
    !relatedObjectValid(value.related_object)
  )
    throw new ApiError(422, 'invalid_webhook', 'Stripe thin event notification is invalid');
  return {
    id: value.id,
    type: value.type,
    created: value.created,
    environment: value.livemode ? 'live' : 'test',
  };
}

/**
 * Retrieves the complete event with a server-only read credential and requires it to match
 * the signed notification exactly. Any mismatch or provider failure is retryable (503).
 */
export async function retrieveStripeThinEvent(
  notification: StripeThinNotification,
  readKey: string,
  fetchImpl: Fetch = fetch,
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetchImpl(
      `https://api.stripe.com/v2/core/events/${encodeURIComponent(notification.id)}`,
      {
        method: 'GET',
        headers: {
          authorization: `Bearer ${readKey}`,
          'stripe-version': STRIPE_V2_API_VERSION,
          accept: 'application/json',
        },
        signal: AbortSignal.timeout(5_000),
        redirect: 'error',
      },
    );
  } catch {
    throw new ApiError(503, 'provider_unavailable', 'Stripe event retrieval failed');
  }
  if (!response.ok)
    throw new ApiError(503, 'provider_unavailable', 'Stripe event retrieval failed');
  let event: unknown;
  try {
    event = await response.json();
  } catch {
    throw new ApiError(503, 'provider_response_invalid', 'Stripe event could not be verified');
  }
  if (!event || typeof event !== 'object' || Array.isArray(event))
    throw new ApiError(503, 'provider_response_invalid', 'Stripe event could not be verified');
  const full = event as Record<string, unknown>;
  if (
    full.object !== 'v2.core.event' ||
    full.id !== notification.id ||
    full.type !== notification.type ||
    full.created !== notification.created ||
    full.livemode !== (notification.environment === 'live') ||
    !relatedObjectValid(full.related_object)
  )
    throw new ApiError(503, 'provider_response_invalid', 'Stripe event could not be verified');
  return full;
}

export interface StripeThinIngressRequest {
  method: string;
  headers: Record<string, string | undefined>;
  rawBody: Buffer;
}

const responseHeaders = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
const json = (statusCode: number, data: unknown) => ({
  statusCode,
  headers: responseHeaders,
  body: JSON.stringify(data),
});

/**
 * Thin-event destination: verify signature, retrieve the authoritative event, store it durably
 * and idempotently, then record it as evidence. It never mutates subscriptions, balances,
 * capital, investment state or the ledger.
 */
export async function executeStripeThinWebhook(
  request: StripeThinIngressRequest,
  dependencies: { config?: Config; fetch?: Fetch; now?: () => Date } = {},
) {
  if (request.method.toUpperCase() !== 'POST')
    return json(405, { error: { code: 'method_not_allowed', message: 'POST required' } });
  if (request.rawBody.length > MAX_BODY)
    return json(413, {
      error: { code: 'payload_too_large', message: 'Request body exceeds 1 MiB' },
    });
  try {
    const config = dependencies.config ?? loadConfig();
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY)
      throw new ApiError(
        503,
        'financial_storage_unavailable',
        'Durable webhook storage is not configured',
      );
    const now = dependencies.now?.() ?? new Date();
    const notification = parseStripeThinNotification(
      verifyStripeSignedObject({
        rawBody: request.rawBody,
        signatureHeader: request.headers['stripe-signature'],
        endpointSecret: config.STRIPE_THIN_WEBHOOK_SECRET,
        toleranceSeconds: config.WEBHOOK_TOLERANCE_SECONDS,
        nowSeconds: Math.floor(now.getTime() / 1000),
      }),
    );
    if (
      !config.STRIPE_WEBHOOK_ENVIRONMENT ||
      notification.environment !== config.STRIPE_WEBHOOK_ENVIRONMENT
    )
      throw new ApiError(
        503,
        'provider_environment_mismatch',
        'Stripe webhook environment is not bound',
      );
    if (!config.STRIPE_EVENTS_READ_KEY)
      throw new ApiError(503, 'provider_not_configured', 'Stripe event retrieval is not configured');

    const event = await retrieveStripeThinEvent(
      notification,
      config.STRIPE_EVENTS_READ_KEY,
      dependencies.fetch,
    );
    // Identity digest is stable across redeliveries and rejects a conflicting event body.
    const payloadDigest = createHash('sha256')
      .update(
        JSON.stringify([notification.id, notification.type, notification.created, notification.environment]),
      )
      .digest('hex');
    const operations = new SupabaseFinancialOperations(
      config.SUPABASE_URL,
      config.SUPABASE_SERVICE_ROLE_KEY,
      dependencies.fetch,
    );
    const insertion = await operations.recordWebhook({
      provider: STRIPE_THIN_PROVIDER,
      environment: notification.environment,
      providerEventId: notification.id,
      payloadDigest,
      payload: event,
      signatureVerifiedAt: now.toISOString(),
    });
    const outcome = await processStoredWebhook(
      new SupabaseFencedWebhookStore(
        config.SUPABASE_URL,
        config.SUPABASE_SERVICE_ROLE_KEY,
        dependencies.fetch,
      ),
      {
        provider: STRIPE_THIN_PROVIDER,
        environment: notification.environment,
        providerEventId: notification.id,
      },
    );
    if (outcome === 'deferred')
      return json(503, { received: true, action: 'deferred', retryable: true });
    const duplicate = outcome === 'duplicate' || insertion === 'duplicate';
    return json(duplicate ? 200 : 202, { received: true, duplicate, action: outcome });
  } catch (error) {
    const safe =
      error instanceof ApiError
        ? error
        : new ApiError(500, 'internal_error', 'An unexpected error occurred');
    return json(safe.status, { error: { code: safe.code, message: safe.message } });
  }
}

export async function stripeThinServerlessHandler(req: IncomingMessage, res: ServerResponse) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY) {
      const response = json(413, {
        error: { code: 'payload_too_large', message: 'Request body exceeds 1 MiB' },
      });
      res.writeHead(response.statusCode, response.headers);
      res.end(response.body);
      return;
    }
    chunks.push(buffer);
  }
  const headers = Object.fromEntries(
    Object.entries(req.headers).flatMap(([key, value]) =>
      typeof value === 'string' ? [[key.toLowerCase(), value]] : [],
    ),
  ) as Record<string, string>;
  const response = await executeStripeThinWebhook({
    method: req.method ?? 'GET',
    headers,
    rawBody: Buffer.concat(chunks),
  });
  res.writeHead(response.statusCode, response.headers);
  res.end(response.body);
}
