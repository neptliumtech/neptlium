import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadConfig, type Config } from './config.js';
import { ApiError } from './errors.js';
import { verifyStripeWebhook } from './stripe-webhook.js';
import type { StripeIngressRequest, StripeIngressResponse } from './stripe-serverless.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

export const ONRAMP_EVENT = 'crypto.onramp_session.updated';
const devOrigin = 'https://ntbaoylcrwkowqqvzkno.supabase.co';
const maximumBody = 1_048_576;
const statuses = new Set([
  'initialized',
  'requires_payment',
  'fulfillment_processing',
  'fulfillment_complete',
  'rejected',
]);
const headers = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
function json(statusCode: number, data: unknown): StripeIngressResponse {
  return { statusCode, headers, body: JSON.stringify(data) };
}
function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Dedicated TEST-only admission boundary. This is not a session or settlement authority. */
type OnrampDependencies = { config?: Config; fetch?: typeof fetch; now?: () => Date };

export async function executeStripeOnrampWebhook(
  request: StripeIngressRequest,
  dependencies: OnrampDependencies = {},
): Promise<StripeIngressResponse> {
  if (request.method.toUpperCase() !== 'POST')
    return json(405, { error: { code: 'method_not_allowed', message: 'POST required' } });
  if (request.rawBody.length > maximumBody)
    return json(413, {
      error: { code: 'payload_too_large', message: 'Request body exceeds 1 MiB' },
    });

  try {
    const config = dependencies.config ?? loadConfig();
    if (
      config.NODE_ENV === 'production' ||
      config.VERCEL_ENV === 'production' ||
      config.STRIPE_WEBHOOK_ENVIRONMENT !== 'test' ||
      !config.ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK ||
      !config.STRIPE_ONRAMP_WEBHOOK_SECRET?.startsWith('whsec_') ||
      config.STRIPE_ONRAMP_WEBHOOK_SECRET === config.STRIPE_WEBHOOK_SECRET ||
      config.STRIPE_ONRAMP_WEBHOOK_SECRET === config.STRIPE_THIN_WEBHOOK_SECRET ||
      !config.SUPABASE_URL ||
      new URL(config.SUPABASE_URL).origin !== devOrigin ||
      !config.SUPABASE_SERVICE_ROLE_KEY
    )
      throw new ApiError(503, 'provider_not_configured', 'Onramp sandbox ingress is unavailable');

    const now = dependencies.now?.() ?? new Date();
    const event = verifyStripeWebhook({
      rawBody: request.rawBody,
      signatureHeader: request.headers['stripe-signature'],
      endpointSecret: config.STRIPE_ONRAMP_WEBHOOK_SECRET,
      toleranceSeconds: config.WEBHOOK_TOLERANCE_SECONDS,
      nowSeconds: Math.floor(now.getTime() / 1000),
    });
    if (event.environment !== 'test')
      throw new ApiError(403, 'provider_environment_mismatch', 'Live Onramp events are disabled');
    if (event.type !== ONRAMP_EVENT)
      throw new ApiError(422, 'invalid_webhook', 'Unsupported Onramp event type');

    const session = record(record(event.payload.data)?.object);
    if (
      session?.object !== 'crypto.onramp_session' ||
      session.livemode !== false ||
      typeof session.id !== 'string' ||
      !/^cos_[A-Za-z0-9_]{1,196}$/.test(session.id) ||
      typeof session.status !== 'string' ||
      !statuses.has(session.status)
    )
      throw new ApiError(422, 'invalid_webhook', 'Invalid Onramp session evidence');

    // Whitelist only an event pointer and status hint. Never persist client secrets,
    // KYC, wallet addresses, payment details, metadata, or raw provider payloads.
    const response = await (dependencies.fetch ?? fetch)(
      new URL('/rest/v1/rpc/record_stripe_onramp_test_event', config.SUPABASE_URL),
      {
        method: 'POST',
        headers: {
          ...supabaseServerHeaders(config.SUPABASE_SERVICE_ROLE_KEY),
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          p_event_id: event.id,
          p_session_id: session.id,
          p_status: session.status,
          p_event_created: event.payload.created,
          p_payload_digest: createHash('sha256').update(request.rawBody).digest('hex'),
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok)
      throw new ApiError(503, 'webhook_inbox_unavailable', 'Onramp evidence storage unavailable');
    const result: unknown = await response.json();
    if (result !== 'inserted' && result !== 'duplicate')
      throw new ApiError(
        503,
        'webhook_inbox_unavailable',
        'Onramp evidence not durably acknowledged',
      );
    return json(result === 'inserted' ? 202 : 200, {
      received: true,
      duplicate: result === 'duplicate',
    });
  } catch (error) {
    const safe =
      error instanceof ApiError
        ? error
        : new ApiError(503, 'webhook_inbox_unavailable', 'Onramp ingress unavailable');
    return json(safe.status, { error: { code: safe.code, message: safe.message } });
  }
}

export function createStripeOnrampServerlessHandler(dependencies: OnrampDependencies = {}) {
  return async function stripeOnrampServerlessHandler(req: IncomingMessage, res: ServerResponse) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const buffer = Buffer.from(chunk);
      size += buffer.length;
      if (size > maximumBody) {
        const response = json(413, {
          error: { code: 'payload_too_large', message: 'Request body exceeds 1 MiB' },
        });
        res.writeHead(response.statusCode, response.headers);
        res.end(response.body);
        return;
      }
      chunks.push(buffer);
    }
    const requestHeaders = Object.fromEntries(
      Object.entries(req.headers).flatMap(([key, value]) =>
        typeof value === 'string' ? [[key.toLowerCase(), value]] : [],
      ),
    );
    const response = await executeStripeOnrampWebhook(
      {
        method: req.method ?? 'GET',
        headers: requestHeaders,
        rawBody: Buffer.concat(chunks),
      },
      dependencies,
    );
    res.writeHead(response.statusCode, response.headers);
    res.end(response.body);
  };
}

export const stripeOnrampServerlessHandler = createStripeOnrampServerlessHandler();
