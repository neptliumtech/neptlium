#!/usr/bin/env node
// Missed Stripe snapshot event reconciliation (incident window from 2026-11-30T00:00:00Z).
//
// Recovery never invents a delivery path: events are redelivered by Stripe itself, signed with
// the endpoint secret, through POST /v1/webhooks/stripe. The API then applies the same signature,
// environment binding, durable inbox, fencing and ownership checks as any live delivery, and the
// inbox's (provider, environment, provider_event_id) key plus payload digest make it idempotent.
//
// Modes (all read-only unless --resend is given):
//   plan      List subscribed events in the window and compare each with the durable inbox.
//   describe  Server-side facts for one Checkout event (payment, customer, ownership candidate).
//   resend    Ask Stripe to redeliver the planned events to one endpoint (requires authorization).
//
// Environment (never printed):
//   STRIPE_RECONCILE_KEY        live restricted key: Events read (plan/describe); resend also
//                               needs the permission the Stripe CLI uses for `events resend`.
//   SUPABASE_URL                production project URL (read-only inbox and profile lookups)
//   SUPABASE_SERVICE_ROLE_KEY   server credential, run only from an authorized operator shell
//
// Usage:
//   node scripts/stripe-missed-event-reconciliation.mjs plan [--since 2026-11-30T00:00:00Z]
//   node scripts/stripe-missed-event-reconciliation.mjs describe evt_...
//   node scripts/stripe-missed-event-reconciliation.mjs resend --endpoint we_... --confirm we_...
const SUBSCRIBED = [
  'checkout.session.completed',
  'invoice.paid',
  'customer.subscription.updated',
  'customer.subscription.deleted',
];
const DEFAULT_SINCE = '2026-11-30T00:00:00Z';

const [mode = 'plan', ...rest] = process.argv.slice(2);
const flag = (name) => {
  const index = rest.indexOf(`--${name}`);
  return index >= 0 ? rest[index + 1] : undefined;
};
const need = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

async function stripe(path, init = {}) {
  const response = await fetch(`https://api.stripe.com${path}`, {
    ...init,
    headers: { authorization: `Bearer ${need('STRIPE_RECONCILE_KEY')}`, ...(init.headers ?? {}) },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      `Stripe ${init.method ?? 'GET'} ${path.split('?')[0]} ${response.status} ${body?.error?.code ?? ''}`,
    );
  return body;
}

async function supabase(path) {
  const url = need('SUPABASE_URL');
  const key = need('SUPABASE_SERVICE_ROLE_KEY');
  const response = await fetch(`${url}/rest/v1/${path}`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Supabase ${path.split('?')[0]} ${response.status}`);
  return response.json();
}

async function listEvents(since) {
  const gte = Math.floor(Date.parse(since) / 1000);
  if (!Number.isSafeInteger(gte)) throw new Error('Invalid --since');
  const events = [];
  let after;
  do {
    const query = new URLSearchParams({ limit: '100', 'created[gte]': String(gte) });
    for (const type of SUBSCRIBED) query.append('types[]', type);
    if (after) query.set('starting_after', after);
    const page = await stripe(`/v1/events?${query}`);
    events.push(...page.data);
    after = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (after);
  return events.filter((event) => event.livemode === true);
}

async function inboxState(eventId) {
  const rows = await supabase(
    `provider_webhook_inbox?provider=eq.stripe&environment=eq.live` +
      `&provider_event_id=eq.${encodeURIComponent(eventId)}&select=processing_state,attempts,last_error_code,disposition_action,disposition_reason`,
  );
  return rows[0];
}

async function plan(since) {
  const events = await listEvents(since);
  const items = [];
  for (const event of events.sort((a, b) => a.created - b.created)) {
    const row = await inboxState(event.id);
    const action = !row
      ? 'resend'
      : row.processing_state === 'processed'
        ? 'none_processed'
        : row.processing_state === 'dead_letter'
          ? 'operator_review_dead_letter'
          : 'await_stripe_retry_or_resend';
    items.push({
      id: event.id,
      type: event.type,
      created: new Date(event.created * 1000).toISOString(),
      pending_webhooks: event.pending_webhooks,
      inbox: row?.processing_state ?? 'absent',
      last_error_code: row?.last_error_code ?? null,
      action,
    });
  }
  return {
    since,
    subscribed_types: SUBSCRIBED,
    total: items.length,
    to_resend: items.filter(
      (item) => item.action === 'resend' || item.action === 'await_stripe_retry_or_resend',
    ).length,
    items,
  };
}

async function describe(eventId) {
  if (!/^evt_[A-Za-z0-9_]+$/.test(eventId ?? '')) throw new Error('describe requires an evt_ id');
  const event = await stripe(`/v1/events/${eventId}`);
  if (event.type !== 'checkout.session.completed')
    throw new Error(`Event is ${event.type}, not checkout.session.completed`);
  // Current server-side state, not the event snapshot alone.
  const session = await stripe(`/v1/checkout/sessions/${event.data.object.id}?expand[]=line_items`);
  const userId = session.metadata?.user_id ?? session.client_reference_id ?? null;
  const profile =
    userId && /^[0-9a-f-]{36}$/i.test(userId)
      ? ((await supabase(`profiles?id=eq.${userId}&select=id`))[0] ?? null)
      : null;
  const subscription =
    userId && profile
      ? ((
          await supabase(
            `subscriptions?user_id=eq.${userId}&select=plan,status,stripe_customer_id,stripe_subscription_id`,
          )
        )[0] ?? null)
      : null;
  return {
    event: {
      id: event.id,
      created: new Date(event.created * 1000).toISOString(),
      livemode: event.livemode,
      pending_webhooks: event.pending_webhooks,
    },
    session: {
      id: session.id,
      mode: session.mode,
      status: session.status,
      payment_status: session.payment_status,
      amount_total: session.amount_total,
      currency: session.currency,
      customer: session.customer,
      subscription: session.subscription,
      client_reference_id: session.client_reference_id,
      metadata_user_id: session.metadata?.user_id ?? null,
      metadata_plan: session.metadata?.plan ?? null,
      prices: (session.line_items?.data ?? []).map((item) => ({
        price: item.price?.id,
        lookup_key: item.price?.lookup_key ?? null,
        quantity: item.quantity,
      })),
    },
    neptlium: {
      candidate_user_id: userId,
      profile_exists: Boolean(profile),
      subscription_row: subscription,
      inbox: (await inboxState(event.id)) ?? 'absent',
    },
    fulfilment:
      'NOT PERFORMED. Activation requires verified payment, a server-provisioned binding and owner match.',
  };
}

async function resend(endpoint, confirm, since) {
  if (!/^we_[A-Za-z0-9]+$/.test(endpoint ?? '') || endpoint !== confirm)
    throw new Error('resend requires --endpoint we_... and an identical --confirm value');
  const planned = await plan(since);
  const results = [];
  for (const item of planned.items.filter(
    (entry) => entry.action === 'resend' || entry.action === 'await_stripe_retry_or_resend',
  )) {
    // Same request the official Stripe CLI makes for `stripe events resend <id> --webhook-endpoint <we_>`.
    try {
      await stripe(`/v1/events/${item.id}/retry`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ webhook_endpoint: endpoint }),
      });
      results.push({ id: item.id, requested: true });
    } catch (error) {
      results.push({ id: item.id, requested: false, error: String(error.message) });
    }
  }
  return {
    endpoint,
    requested: results.filter((r) => r.requested).length,
    results,
    next: 'Re-run plan; every event must reach inbox=processed or an explained dead_letter.',
  };
}

const since = flag('since') ?? DEFAULT_SINCE;
const output =
  mode === 'plan'
    ? await plan(since)
    : mode === 'describe'
      ? await describe(rest[0])
      : mode === 'resend'
        ? await resend(flag('endpoint'), flag('confirm'), since)
        : (() => {
            throw new Error(`Unknown mode ${mode}`);
          })();
console.log(JSON.stringify(output, null, 2));
