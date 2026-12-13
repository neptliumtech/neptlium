// Signed acceptance for POST /v1/webhooks/stripe against a real, isolated Supabase stack.
// Drives the exact Vercel entrypoint (stripeServerlessHandler) over HTTP with raw bytes.
// Required environment (disposable local stack only; never production or Dev):
//   ACCEPT_API_DIST       apps/api dist directory to test (any build, e.g. the deployed SHA)
//   ACCEPT_SUPABASE_URL   local API URL, e.g. http://127.0.0.1:54321
//   ACCEPT_SERVICE_KEY    local service-role key
//   ACCEPT_PSQL           command that reads SQL on stdin, e.g. "docker exec -i supabase_db_x psql -U postgres -At"
//   ACCEPT_PLAN           plan bound by seed.sql (premium for NXN builds, pro for pre-NXN builds)
import { createHmac, createHash, randomUUID } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const need = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};
const dist = resolve(need('ACCEPT_API_DIST'));
const supabaseUrl = need('ACCEPT_SUPABASE_URL');
const serviceKey = need('ACCEPT_SERVICE_KEY');
const psql = need('ACCEPT_PSQL');
const plan = need('ACCEPT_PLAN');
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(supabaseUrl))
  throw new Error('Acceptance only runs against a local Supabase stack');

// Synthetic secrets generated per run; they never match any real endpoint.
const SNAPSHOT_SECRET = `whsec_${randomUUID().replaceAll('-', '')}`;
const OTHER_SECRET = `whsec_${randomUUID().replaceAll('-', '')}`;
Object.assign(process.env, {
  NODE_ENV: 'test',
  SUPABASE_URL: supabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: serviceKey,
  STRIPE_WEBHOOK_SECRET: SNAPSHOT_SECRET,
  STRIPE_WEBHOOK_ENVIRONMENT: 'live',
  WEBHOOK_TOLERANCE_SECONDS: '300',
});

const { stripeServerlessHandler } = await import(
  pathToFileURL(join(dist, 'stripe-serverless.js')).href
);
const server = createServer((req, res) => {
  stripeServerlessHandler(req, res).catch((error) => {
    res.writeHead(599);
    res.end(String(error?.message ?? error));
  });
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const endpoint = `http://127.0.0.1:${server.address().port}/v1/webhooks/stripe`;

const sql = (text) =>
  execSync(psql, { input: `\\set ON_ERROR_STOP on\n${text}\n`, encoding: 'utf8' }).trim();
const rest = async (path) => {
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}` },
  });
  if (!response.ok) throw new Error(`REST ${path} ${response.status}`);
  return response.json();
};
const inbox = (id) =>
  rest(
    `provider_webhook_inbox?provider=eq.stripe&provider_event_id=eq.${id}` +
      '&select=environment,processing_state,payload_digest,attempts,last_error_code,disposition_action,disposition_reason',
  );
const subscription = async (user) =>
  (await rest(`subscriptions?user_id=eq.${user}&select=plan,status,stripe_last_event_id`))[0];

const sign = (raw, secret = SNAPSHOT_SECRET, at = Math.floor(Date.now() / 1000)) =>
  `t=${at},v1=${createHmac('sha256', secret).update(`${at}.`).update(raw).digest('hex')}`;
const post = async (raw, signature) => {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(signature ? { 'stripe-signature': signature } : {}),
    },
    body: raw,
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

const A = 'a0000000-0000-4000-8000-00000000000a';
const B = 'b0000000-0000-4000-8000-00000000000b';
const run = randomUUID().replaceAll('-', '').slice(0, 12);
let created = Math.floor(Date.now() / 1000) - 3000;
const event = (type, object, { livemode = true, id } = {}) => ({
  id: id ?? `evt_acc${run}${(created % 100000).toString().padStart(5, '0')}`,
  object: 'event',
  type,
  livemode,
  created: ++created,
  api_version: '2026-11-18.endive',
  data: { object },
});
const checkout = (user, customer, sub) => ({
  id: `cs_live_acc${run}`,
  object: 'checkout.session',
  mode: 'subscription',
  payment_status: 'paid',
  customer,
  subscription: sub,
  metadata: { user_id: user, plan },
});
const subUpdated = (status, user = A) => ({
  id: 'sub_AcceptanceA',
  object: 'subscription',
  status,
  customer: 'cus_AcceptanceA',
  metadata: { user_id: user, plan },
});
// Raw bytes with indentation and non-ASCII exercise byte-exact verification, not JSON re-serialisation.
const raw = (value) =>
  Buffer.from(
    `${JSON.stringify(value, null, 2)}\n`.replace(
      '"object": "event"',
      '"object": "event", "note": "café ✓"',
    ),
    'utf8',
  );
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` :: ${detail}` : ''}`);
};
const isTwoXX = (status) => status >= 200 && status < 300;

try {
  // 1. Unauthorized: missing, foreign-secret and stale signatures never reach storage.
  const probe = event(
    'checkout.session.completed',
    checkout(A, 'cus_AcceptanceA', 'sub_AcceptanceA'),
  );
  const probeRaw = raw(probe);
  const unsigned = await post(probeRaw);
  const foreign = await post(probeRaw, sign(probeRaw, OTHER_SECRET));
  const stale = await post(
    probeRaw,
    sign(probeRaw, SNAPSHOT_SECRET, Math.floor(Date.now() / 1000) - 3600),
  );
  const tampered = await post(Buffer.concat([probeRaw, Buffer.from(' ')]), sign(probeRaw));
  check('unsigned request rejected 401', unsigned.status === 401, unsigned.body?.error?.code);
  check(
    'endpoint-specific secret: other endpoint secret rejected 401',
    foreign.status === 401,
    foreign.body?.error?.code,
  );
  check('stale timestamp rejected 401', stale.status === 401, stale.body?.error?.message);
  check('raw body: one appended byte breaks the signature 401', tampered.status === 401);
  check('no rejected request was stored', (await inbox(probe.id)).length === 0);

  // 2. Environment binding: a correctly signed test-mode event is refused by a live-bound endpoint.
  const testMode = event('customer.subscription.updated', subUpdated('active'), {
    livemode: false,
  });
  const testRaw = raw(testMode);
  const testResult = await post(testRaw, sign(testRaw));
  check(
    'test-mode event refused by live binding (non-2xx)',
    !isTwoXX(testResult.status),
    `${testResult.status} ${testResult.body?.error?.code}`,
  );
  check('environment-mismatched event not stored', (await inbox(testMode.id)).length === 0);

  // 3. Storage unavailable: never acknowledge an event that is not durably stored.
  const outage = event('customer.subscription.updated', subUpdated('active'));
  const outageRaw = raw(outage);
  process.env.SUPABASE_URL = 'http://127.0.0.1:9';
  const outageResult = await post(outageRaw, sign(outageRaw));
  process.env.SUPABASE_URL = supabaseUrl;
  check(
    'storage outage returns non-2xx',
    !isTwoXX(outageResult.status),
    String(outageResult.status),
  );
  check('storage outage stored nothing', (await inbox(outage.id)).length === 0);

  // 4. Durable ingestion + transactional entitlement for the bound owner.
  const good = event(
    'checkout.session.completed',
    checkout(A, 'cus_AcceptanceA', 'sub_AcceptanceA'),
  );
  const goodRaw = raw(good);
  const first = await post(goodRaw, sign(goodRaw));
  const [goodRow] = await inbox(good.id);
  const subA = await subscription(A);
  check(
    'paid bound Checkout acknowledged 2xx',
    isTwoXX(first.status),
    `${first.status} ${JSON.stringify(first.body)}`,
  );
  check(
    '2xx only after durable row exists',
    Boolean(goodRow) && goodRow.payload_digest === digest(goodRaw),
    goodRow?.processing_state,
  );
  check(
    'event processed in the fenced transaction',
    goodRow?.processing_state === 'processed' &&
      goodRow?.disposition_action === 'subscription_update',
  );
  check(
    'entitlement set from server binding',
    subA?.status === 'active' && subA?.plan === plan && subA?.stripe_last_event_id === good.id,
    JSON.stringify(subA),
  );

  // 5. Idempotency and duplicate protection.
  const again = await post(goodRaw, sign(goodRaw));
  check(
    'identical redelivery acknowledged as duplicate',
    isTwoXX(again.status) && again.body?.duplicate === true,
    `${again.status} ${JSON.stringify(again.body)}`,
  );
  check('redelivery kept one inbox row', (await inbox(good.id)).length === 1);
  const forged = Buffer.from(goodRaw.toString('utf8').replace('"paid"', '"paid" '), 'utf8');
  const conflict = await post(forged, sign(forged));
  const [afterConflict] = await inbox(good.id);
  check(
    'same event id with different bytes rejected (non-2xx)',
    !isTwoXX(conflict.status),
    `${conflict.status} ${conflict.body?.error?.code}`,
  );
  check(
    'stored payload unchanged after conflicting delivery',
    afterConflict?.payload_digest === digest(goodRaw),
  );

  // 6. Ownership integrity: B cannot claim A's bound customer/subscription.
  const hijack = event(
    'checkout.session.completed',
    checkout(B, 'cus_AcceptanceA', 'sub_AcceptanceA'),
  );
  const hijackRaw = raw(hijack);
  const hijackResult = await post(hijackRaw, sign(hijackRaw));
  const [hijackRow] = await inbox(hijack.id);
  check(
    'cross-owner Checkout not acknowledged as processed',
    !isTwoXX(hijackResult.status),
    `${hijackResult.status} ${hijackResult.body?.error?.code}`,
  );
  check(
    'cross-owner Checkout stored durably as failed evidence',
    hijackRow?.processing_state === 'failed',
    `${hijackRow?.processing_state} ${hijackRow?.last_error_code}`,
  );
  check('member B gained no entitlement', (await subscription(B))?.plan === 'free');
  check(
    'member A entitlement unchanged by hijack attempt',
    (await subscription(A))?.stripe_last_event_id === good.id,
  );

  // 7. Unbound Checkout (no server-provisioned binding) fails closed: no fulfilment.
  const unbound = event(
    'checkout.session.completed',
    checkout(B, 'cus_AcceptanceUnbound', 'sub_AcceptanceUnbound'),
  );
  const unboundRaw = raw(unbound);
  const unboundResult = await post(unboundRaw, sign(unboundRaw));
  const [unboundRow] = await inbox(unbound.id);
  check(
    'unbound Checkout not fulfilled (non-2xx, retryable)',
    !isTwoXX(unboundResult.status),
    `${unboundResult.status} ${unboundResult.body?.error?.code}`,
  );
  check(
    'unbound Checkout retained durably for reconciliation',
    unboundRow?.processing_state === 'failed',
    `${unboundRow?.processing_state} ${unboundRow?.last_error_code}`,
  );
  check('unbound Checkout activated nothing', (await subscription(B))?.plan === 'free');

  // 8. Retry recovery: a stored event that failed processes on Stripe's next delivery once due.
  const pastDue = event('customer.subscription.updated', subUpdated('past_due'));
  const pastDueRaw = raw(pastDue);
  sql(
    `update public.stripe_subscription_bindings set subscription_id='sub_AcceptanceA_hold' where customer_id='cus_AcceptanceA';`,
  );
  const pastDueFirst = await post(pastDueRaw, sign(pastDueRaw));
  const [pastDueFailed] = await inbox(pastDue.id);
  sql(`update public.stripe_subscription_bindings set subscription_id='sub_AcceptanceA' where customer_id='cus_AcceptanceA';
       update public.provider_webhook_inbox set next_attempt_at = now() - interval '1 second'
       where provider='stripe' and provider_event_id='${pastDue.id}';`);
  const pastDueRetry = await post(pastDueRaw, sign(pastDueRaw));
  const [pastDueRow] = await inbox(pastDue.id);
  check(
    'transient processing failure returned non-2xx and kept the row',
    !isTwoXX(pastDueFirst.status) && pastDueFailed?.processing_state === 'failed',
    `${pastDueFirst.status} ${pastDueFailed?.processing_state}`,
  );
  check(
    'Stripe retry of the same bytes recovers and processes',
    isTwoXX(pastDueRetry.status) && pastDueRow?.processing_state === 'processed',
    `${pastDueRetry.status} ${pastDueRow?.processing_state} attempts=${pastDueRow?.attempts}`,
  );
  check('recovered event applied provider state', (await subscription(A))?.status === 'past_due');

  // 9. Ordering: an older event delivered late never regresses newer state.
  const stale2 = {
    ...event('customer.subscription.updated', subUpdated('active')),
    created: created - 50,
  };
  const staleRaw = raw(stale2);
  const staleResult = await post(staleRaw, sign(staleRaw));
  check(
    'older event acknowledged without regressing state',
    isTwoXX(staleResult.status) && (await subscription(A))?.status === 'past_due',
    `${staleResult.status}`,
  );
} finally {
  server.close();
}

const failed = results.filter((r) => !r.ok);
const evidence = {
  dist_build_id: process.env.ACCEPT_BUILD_ID ?? 'unspecified',
  plan,
  executed_at: new Date().toISOString(),
  passed: results.length - failed.length,
  failed: failed.length,
  results,
};
const body = JSON.stringify(evidence, null, 2);
console.log(`\nEVIDENCE sha256=${digest(Buffer.from(body))}`);
console.log(body);
process.exit(failed.length ? 1 : 0);
