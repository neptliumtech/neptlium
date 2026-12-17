import type { Config } from './config.js';
import { ApiError } from './errors.js';
import type { FinancialRepository } from './financial-repository.js';
import { SupabaseSandboxOnrampConsentStore } from './stripe-onramp-consent.js';
import {
  createSandboxOnrampSession,
  observeSandboxOnrampSession,
  SupabaseSandboxOnrampStore,
} from './stripe-onramp-sandbox.js';

const pathPattern = /^\/v1\/funding\/intents\/([0-9a-f-]{36})\/onramp$/i;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const devDatabase = 'https://ntbaoylcrwkowqqvzkno.supabase.co';

export async function handleSandboxOnrampRoute(
  context: { method: string; path: string; query: URLSearchParams; body: unknown },
  deps: {
    config: Config;
    repository: Pick<FinancialRepository, 'getFundingIntent' | 'getDepositRoute'>;
    ownerId: () => Promise<string>;
    request?: typeof fetch;
  },
) {
  const match = pathPattern.exec(context.path);
  if (!match?.[1] || !uuid.test(match[1])) return undefined;
  if (context.method !== 'POST' && context.method !== 'GET') return undefined;
  const ownerId = await deps.ownerId();
  const { config } = deps;
  if (
    !uuid.test(ownerId) ||
    config.NODE_ENV !== 'preview' ||
    !config.STRIPE_ONRAMP_STANDARD_PREVIEW ||
    config.STRIPE_WEBHOOK_ENVIRONMENT !== 'test' ||
    !config.ENABLE_STRIPE_ONRAMP_SANDBOX_SESSIONS ||
    !config.STRIPE_ONRAMP_SECRET_KEY ||
    !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(config.STRIPE_ONRAMP_SECRET_KEY) ||
    config.SUPABASE_URL !== devDatabase ||
    !config.SUPABASE_SERVICE_ROLE_KEY
  )
    throw new ApiError(503, 'provider_capability_unavailable', 'Onramp sandbox is unavailable');

  // Explicitly reject client-supplied owner, wallet, amount, eligibility, mode,
  // session ID, or any other overrides. Stripe collects the purchase amount.
  if (
    context.query.size ||
    (context.method === 'POST' &&
      context.body !== undefined &&
      context.body !== null &&
      (typeof context.body !== 'object' ||
        Array.isArray(context.body) ||
        Object.keys(context.body).length))
  )
    throw new ApiError(422, 'validation_failed', 'Onramp request does not accept overrides');

  const request = deps.request ?? fetch;
  const consent = new SupabaseSandboxOnrampConsentStore(
    config.SUPABASE_URL,
    config.SUPABASE_SERVICE_ROLE_KEY,
    request,
  );
  const store = new SupabaseSandboxOnrampStore(
    config.SUPABASE_URL,
    config.SUPABASE_SERVICE_ROLE_KEY,
    request,
  );
  const onramp = {
    repository: deps.repository,
    consent,
    store,
    sandboxApproved: true,
    stripeTestKey: config.STRIPE_ONRAMP_SECRET_KEY,
    request,
  };
  try {
    const input = { ownerId, fundingIntentId: match[1] };
    const data =
      context.method === 'POST'
        ? await createSandboxOnrampSession(onramp, input)
        : await observeSandboxOnrampSession(onramp, input);
    return { status: 200, data };
  } catch {
    // Provider errors and response payloads may contain secrets or identifiers.
    throw new ApiError(503, 'provider_capability_unavailable', 'Onramp session is unavailable');
  }
}
