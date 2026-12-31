import { subscriptionStatus } from './stripe-webhook.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

type Config = {
  environment: 'live' | 'test';
  stripeKey: string;
  supabaseUrl: string;
  serviceKey: string;
  request?: typeof fetch;
};

// Internal read-only investigation for ambiguous ordering or missed events.
// https://docs.stripe.com/api/subscriptions/retrieve
export async function inspectStripeSubscription(config: Config, rowId: string) {
  const { environment, stripeKey, supabaseUrl, serviceKey, request = fetch } = config;
  if (
    !['live', 'test'].includes(environment) ||
    !new RegExp('^(sk|rk)_' + environment + '_[A-Za-z0-9_]+$').test(stripeKey) ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(rowId) ||
    supabaseUrl !==
      (environment === 'live'
        ? 'https://udghxwlhztwxvkjaefjh.supabase.co'
        : 'https://ntbaoylcrwkowqqvzkno.supabase.co') ||
    !serviceKey?.trim()
  )
    throw new Error('Invalid reconciliation configuration');
  const url = new URL('/rest/v1/stripe_subscription_bindings', supabaseUrl);
  if (url.protocol !== 'https:') throw new Error('Invalid reconciliation storage');
  url.search = new URLSearchParams({
    select:
      'subscription_row_id,customer_id,subscription_id,environment,subscriptions!inner(id,stripe_customer_id,stripe_subscription_id,stripe_provider_status,stripe_last_event_id,stripe_last_event_created)',
    subscription_row_id: 'eq.' + rowId,
    environment: 'eq.' + environment,
    limit: '2',
  }).toString();
  async function read(target: URL, headers: HeadersInit) {
    try {
      const response = await request(target, {
        method: 'GET',
        headers,
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (response.status !== 200) throw new Error();
      return await response.json();
    } catch {
      throw new Error('Subscription reconciliation unavailable');
    }
  }
  async function binding() {
    const rows = await read(url, supabaseServerHeaders(serviceKey));
    const b = Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
    const s = b?.subscriptions;
    if (
      b?.environment !== environment ||
      b.subscription_row_id !== rowId ||
      s?.id !== rowId ||
      typeof b.customer_id !== 'string' ||
      !/^cus_[A-Za-z0-9_]+$/.test(b.customer_id) ||
      typeof b.subscription_id !== 'string' ||
      !/^sub_[A-Za-z0-9_]+$/.test(b.subscription_id) ||
      b.customer_id !== s.stripe_customer_id ||
      b.subscription_id !== s.stripe_subscription_id ||
      (s.stripe_provider_status !== null && !subscriptionStatus(s.stripe_provider_status))
    )
      throw new Error('Subscription binding unavailable');
    return {
      customer: b.customer_id,
      subscription: b.subscription_id,
      status: subscriptionStatus(s.stripe_provider_status) ?? null,
      event: s.stripe_last_event_id,
      created: s.stripe_last_event_created,
    };
  }
  const before = await binding();
  const snapshot = await read(
    new URL('https://api.stripe.com/v1/subscriptions/' + before.subscription),
    { Authorization: 'Bearer ' + stripeKey },
  );
  const status = subscriptionStatus(snapshot?.status);
  if (
    !status ||
    snapshot.object !== 'subscription' ||
    snapshot.id !== before.subscription ||
    snapshot.customer !== before.customer ||
    snapshot.livemode !== (environment === 'live')
  )
    throw new Error('Stripe subscription evidence mismatch');
  if (JSON.stringify(before) !== JSON.stringify(await binding()))
    throw new Error('Subscription changed during reconciliation');
  return {
    recordedStatus: before.status,
    providerStatus: status,
    comparison:
      before.status === null ? 'uninitialized' : before.status === status ? 'matched' : 'diverged',
    canonicalMutation: false,
  } as const;
}
