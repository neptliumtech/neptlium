import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, createHmac } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { createServer, request as httpRequest } from 'node:http';
import { once } from 'node:events';
import { PGlite } from '@electric-sql/pglite';
import { loadConfig } from '../dist/config.js';
import {
  createStripeOnrampServerlessHandler,
  executeStripeOnrampWebhook,
} from '../dist/stripe-onramp-webhook.js';

const now = new Date('2026-12-16T06:00:00Z');
const timestamp = Math.floor(now.getTime() / 1000);
const secret = 'whsec_fixture_onramp';
const base = {
  NODE_ENV: 'test',
  VERCEL_ENV: 'preview',
  VERCEL_TARGET_ENV: 'preview',
  API_ALLOWED_ORIGINS: 'https://fixture.vercel.app',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_fixture',
  SUPABASE_URL: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture',
  STRIPE_ONRAMP_WEBHOOK_SECRET: secret,
  STRIPE_WEBHOOK_ENVIRONMENT: 'test',
  ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'true',
};
function request(overrides = {}, sessionOverrides = {}, signer = secret, time = timestamp) {
  const payload = {
    id: 'evt_fixture',
    type: 'crypto.onramp_session.updated',
    livemode: false,
    created: timestamp,
    data: {
      object: {
        id: 'cos_fixture',
        object: 'crypto.onramp_session',
        livemode: false,
        status: 'fulfillment_complete',
        client_secret: 'sensitive_fixture',
        kyc_details: { email: 'private@example.test' },
        transaction_details: { wallet_address: 'private-wallet-fixture' },
        ...sessionOverrides,
      },
    },
    ...overrides,
  };
  const rawBody = Buffer.from(JSON.stringify(payload));
  const signature = createHmac('sha256', signer)
    .update(Buffer.concat([Buffer.from(time + '.'), rawBody]))
    .digest('hex');
  return {
    method: 'POST',
    headers: { 'stripe-signature': 't=' + time + ',v1=' + signature },
    rawBody,
  };
}
const invoke = (req, extra = {}, fetch = async () => Response.json('unexpected')) =>
  executeStripeOnrampWebhook(req, {
    environment: { ...base, ...extra },
    now: () => now,
    fetch,
  });

async function assertDenied(req, extra, expectedStatus) {
  let storageCalls = 0;
  const result = await invoke(req, extra, async () => {
    storageCalls++;
    return Response.json('inserted');
  });
  assert.equal(storageCalls, 0, 'Denial must happen before any storage request');
  assert.equal(result.statusCode, expectedStatus);
}

test('raw serverless adapter preserves signed bytes across stream chunks and rejects tampering', async () => {
  const rawBody = Buffer.from(JSON.stringify(JSON.parse(request().rawBody), null, 2) + '\n');
  const signature = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(timestamp + '.'), rawBody]))
    .digest('hex');
  const stored = [];
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    now: () => now,
    fetch: async (url, options) => {
      stored.push({ url: url.pathname, body: JSON.parse(options.body) });
      return Response.json('inserted');
    },
  });
  const dispatch = async (body) => {
    const req = Object.assign(Readable.from([body.subarray(0, 11), body.subarray(11)]), {
      method: 'POST',
      headers: { 'Stripe-Signature': 't=' + timestamp + ',v1=' + signature },
    });
    let status;
    let data;
    await handler(req, {
      writeHead: (code) => {
        status = code;
      },
      end: (response) => {
        data = JSON.parse(response);
      },
    });
    return { status, data };
  };
  assert.equal((await dispatch(rawBody)).status, 202);
  assert.equal(stored.length, 1);
  assert.equal(stored[0].url, '/rest/v1/rpc/record_stripe_onramp_test_event');
  assert.equal(stored[0].body.p_payload_digest, createHash('sha256').update(rawBody).digest('hex'));
  assert.equal((await dispatch(Buffer.concat([rawBody, Buffer.from(' ')]))).status, 401);
  assert.equal(stored.length, 1);
});

test('accepts only redacted event pointer, records durable receipt, never makes ledger write', async () => {
  const result = await invoke(request(), {}, async (url, options) => {
    assert.equal(url.pathname, '/rest/v1/rpc/record_stripe_onramp_test_event');
    assert.equal(options.headers.apikey, 'sb_secret_fixture');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, undefined);
    const body = JSON.parse(options.body);
    assert.deepEqual(Object.keys(body).sort(), [
      'p_event_created',
      'p_event_id',
      'p_payload_digest',
      'p_session_id',
      'p_status',
    ]);
    assert.equal(body.p_status, 'fulfillment_complete');
    assert.equal(body.p_session_id, 'cos_fixture');
    assert.match(body.p_payload_digest, /^[a-f0-9]{64}$/);
    assert.ok(!options.body.includes('sensitive_fixture'));
    return Response.json('inserted');
  });
  assert.equal(result.statusCode, 202);
  assert.deepEqual(JSON.parse(result.body), { received: true, duplicate: false });
});
test('duplicate receipt is acknowledged only by durable RPC response', async () => {
  assert.equal(
    (await invoke(request(), {}, async () => Response.json('duplicate'))).statusCode,
    200,
  );
  for (const response of [
    Response.json('unknown'),
    new Response('', { status: 409 }),
    new Response('', { status: 500 }),
  ])
    assert.equal((await invoke(request(), {}, async () => response)).statusCode, 503);
});
test('privileged RPC refuses redirects and does not acknowledge a redirected response', async () => {
  let requests = 0;
  const result = await invoke(request(), {}, async (url, options) => {
    requests++;
    assert.equal(url.origin, base.SUPABASE_URL);
    assert.equal(options.redirect, 'error');
    return Response.redirect('https://other.example.test/inbox', 307);
  });
  assert.equal(result.statusCode, 503);
  assert.equal(requests, 1);
  assert.equal(JSON.parse(result.body).error.code, 'webhook_inbox_unavailable');
  const rejected = await invoke(request(), {}, async (_url, options) => {
    assert.equal(options.redirect, 'error');
    throw new TypeError('redirect rejected');
  });
  assert.equal(rejected.statusCode, 503);
});
test('stream adapter immediately denies methods, bounds chunked input, and handles read failure', async () => {
  let storageCalls = 0;
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    fetch: async () => {
      storageCalls++;
      return Response.json('inserted');
    },
  });
  const dispatch = async (stream, method, requestHeaders = request().headers) => {
    let status;
    let headers;
    let body;
    await handler(Object.assign(stream, { method, headers: requestHeaders }), {
      writeHead: (code, values) => {
        status = code;
        headers = values;
      },
      end: (value) => {
        body = JSON.parse(value);
      },
    });
    return { status, headers, body };
  };
  let readCount = 0;
  const unused = Readable.from(
    (async function* () {
      readCount++;
      yield Buffer.from('unused');
    })(),
  );
  assert.equal((await dispatch(unused, 'GET')).status, 405);
  assert.equal(readCount, 0);
  const unsigned = await dispatch(unused, 'POST', {});
  assert.equal(unsigned.status, 401);
  assert.equal(unsigned.headers.connection, 'close');
  assert.equal(readCount, 0);
  assert.equal(storageCalls, 0);
  unused.destroy();

  const oversized = Readable.from(
    (async function* () {
      yield Buffer.alloc(800_000);
      yield Buffer.alloc(300_000);
      yield Buffer.alloc(2);
    })(),
  );
  const over = await dispatch(oversized, 'POST');
  assert.equal(over.status, 413);
  assert.equal(over.headers.connection, 'close');
  assert.equal(
    oversized.destroyed,
    false,
    'response is sent without destroying unfinished request',
  );
  oversized.destroy();

  const broken = Readable.from(
    (async function* () {
      yield Buffer.from('part');
      throw new Error('stream failed');
    })(),
  );
  const failure = await dispatch(broken, 'POST');
  assert.equal(failure.status, 400);
  assert.equal(failure.headers.connection, 'close');
  assert.equal(failure.body.error.code, 'invalid_webhook');
  assert.equal(storageCalls, 0);
});
test('disabled and ineligible POSTs never read the body or call storage', async () => {
  for (const override of [
    { ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'false' },
    { VERCEL_ENV: 'production', NODE_ENV: 'development' },
    { VERCEL_TARGET_ENV: undefined },
    { VERCEL_TARGET_ENV: 'production' },
    { VERCEL_TARGET_ENV: 'development' },
    { VERCEL_TARGET_ENV: 'staging' },
    { VERCEL_ENV: undefined },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: 'whsec_' },
    { STRIPE_WEBHOOK_ENVIRONMENT: 'live' },
  ]) {
    for (const requestHeaders of [{}, request().headers]) {
      let streamReads = 0;
      let storageCalls = 0;
      const handler = createStripeOnrampServerlessHandler({
        environment: { ...base, ...override },
        fetch: async () => {
          storageCalls++;
          return Response.json('inserted');
        },
      });
      const req = Object.assign(
        Readable.from(
          (async function* () {
            streamReads++;
            yield Buffer.from('unread');
          })(),
        ),
        { method: 'POST', headers: requestHeaders },
      );
      let code;
      await handler(req, {
        writeHead: (status) => {
          code = status;
        },
        end: () => {},
      });
      assert.equal(code, 503);
      assert.equal(streamReads, 0);
      assert.equal(storageCalls, 0);
      req.destroy();
    }
  }
});
async function listenLocally(handler) {
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    url: 'http://127.0.0.1:' + server.address().port,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}
test('real HTTP redirect does not forward privileged RPC headers or body', async () => {
  let redirectedRequests = 0;
  let originalRequests = 0;
  const target = await listenLocally((_req, res) => {
    redirectedRequests++;
    res.end('inserted');
  });
  const source = await listenLocally((req, res) => {
    originalRequests++;
    req.resume();
    res.writeHead(307, { location: target.url + '/inbox' });
    res.end();
  });
  try {
    const result = await invoke(request(), {}, (_url, options) =>
      fetch(source.url + '/rpc', options),
    );
    assert.equal(result.statusCode, 503);
    assert.equal(originalRequests, 1);
    assert.equal(redirectedRequests, 0);
  } finally {
    await source.close();
    await target.close();
  }
});
test('real HTTP adapter returns 413 while oversized chunked request is unfinished', async () => {
  let storageCalls = 0;
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    fetch: async () => {
      storageCalls++;
      return Response.json('inserted');
    },
  });
  const server = await listenLocally(handler);
  try {
    const response = await new Promise((resolve, reject) => {
      const req = httpRequest(
        server.url,
        { method: 'POST', headers: { ...request().headers, 'transfer-encoding': 'chunked' } },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks)) });
            req.destroy();
          });
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.setTimeout(3000, () => req.destroy(new Error('oversize response timed out')));
      req.write(Buffer.alloc(800_000));
      req.write(Buffer.alloc(300_000));
      // Intentionally do not finish the request: Vercel's Node handler must flush
      // its bounded response even when the peer has more data to send.
    });
    assert.equal(response.status, 413);
    assert.equal(response.body.error.code, 'payload_too_large');
    assert.equal(storageCalls, 0);
  } finally {
    await server.close();
  }
});
test('real HTTP adapter bounds a stalled request body without verifying or storing it', async () => {
  let storageCalls = 0;
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    bodyReadTimeoutMs: 40,
    fetch: async () => {
      storageCalls++;
      return Response.json('inserted');
    },
  });
  const server = await listenLocally(handler);
  try {
    const response = await new Promise((resolve, reject) => {
      const req = httpRequest(
        server.url,
        { method: 'POST', headers: { ...request().headers, 'transfer-encoding': 'chunked' } },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks)) });
            req.destroy();
          });
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.setTimeout(3000, () => req.destroy(new Error('body deadline did not respond')));
      req.write('partial body');
      // Never finish the body: admission must time out without an RPC.
    });
    assert.equal(response.status, 408);
    assert.equal(response.body.error.code, 'invalid_webhook');
    assert.equal(storageCalls, 0);
  } finally {
    await server.close();
  }
});
test('stalled HTTP body releases the server request after flushing the deadline response without client abort', async () => {
  let storageCalls = 0;
  let requestClosed;
  let receivedRequest;
  const closed = new Promise((resolve) => {
    requestClosed = resolve;
  });
  const handler = createStripeOnrampServerlessHandler({
    config: loadConfig(base),
    bodyReadTimeoutMs: 40,
    fetch: async () => { storageCalls++; return Response.json('inserted'); },
  });
  const server = await listenLocally((req, res) => {
    receivedRequest = req;
    req.once('close', requestClosed);
    return handler(req, res);
  });
  let client;
  try {
    const response = await new Promise((resolve, reject) => {
      client = httpRequest(
        server.url,
        { method: 'POST', headers: { ...request().headers, 'transfer-encoding': 'chunked' } },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => resolve({
            status: res.statusCode,
            body: JSON.parse(Buffer.concat(chunks)),
            connection: res.headers.connection,
          }));
          res.on('error', reject);
        },
      );
      client.on('error', reject);
      client.setTimeout(3000, () => client.destroy(new Error('deadline did not respond')));
      client.write('partial body'); // Deliberately leave it open; do not destroy on response.
    });
    assert.equal(response.status, 408);
    assert.equal(response.body.error.code, 'invalid_webhook');
    assert.equal(response.connection, 'close');
    let timer;
    try {
      await Promise.race([
        closed,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('server request did not close')), 1000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    assert.equal(receivedRequest.destroyed, true);
    assert.equal(storageCalls, 0);
  } finally {
    client?.destroy();
    await server.close();
  }
});
test('disabled, production target, conflicting signing secrets, wrong database and missing TEST mode fail closed', async () => {
  for (const config of [
    { ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: 'false' },
    { VERCEL_ENV: undefined, NODE_ENV: 'production' },
    { VERCEL_ENV: undefined, NODE_ENV: 'development' },
    { VERCEL_ENV: undefined, NODE_ENV: undefined },
    { VERCEL_ENV: 'development' },
    { VERCEL_ENV: 'unrecognized' },
    { VERCEL_ENV: 'production', NODE_ENV: 'development' },
    { VERCEL_TARGET_ENV: undefined },
    { VERCEL_TARGET_ENV: 'production' },
    { VERCEL_TARGET_ENV: 'development' },
    { VERCEL_TARGET_ENV: 'staging' },
    { VERCEL_ENV: 'production', NODE_ENV: undefined },
    { VERCEL_ENV: 'production', NODE_ENV: 'test' },
    { SUPABASE_URL: 'https://production.example.test' },
    { STRIPE_WEBHOOK_SECRET: secret },
    { STRIPE_THIN_WEBHOOK_SECRET: secret },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: '' },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: 'whsec_' },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: 'whsec_bad suffix' },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: 'whsec_bad\n' },
    { STRIPE_ONRAMP_WEBHOOK_SECRET: ' whsec_bad' },
    { STRIPE_WEBHOOK_ENVIRONMENT: undefined },
    { STRIPE_WEBHOOK_ENVIRONMENT: 'live' },
  ]) {
    await assertDenied(request(), config, 503);
  }
});
test('signature, age, event type, mode, status and session identity enforced', async () => {
  await assertDenied(request({}, {}, 'wrong'), {}, 401);
  await assertDenied(request({}, {}, secret, timestamp - 301), {}, 401);
  await assertDenied(request({ livemode: true }), {}, 403);
  for (const req of [
    request({ type: 'invoice.paid' }),
    request({ created: -1 }),
    request({ id: 'invalid' }),
    request({}, { livemode: true }),
    request({}, { status: 'unknown' }),
    request({}, { id: 'not_a_session' }),
    request({}, { object: 'payment_intent' }),
  ]) {
    await assertDenied(req, {}, 422);
  }
});
test('oversize and non-POST requests rejected before credentials or storage', async () => {
  await assertDenied({ ...request(), method: 'GET' }, {}, 405);
  await assertDenied({ ...request(), rawBody: Buffer.alloc(1_048_577) }, {}, 413);
});
test('all five documented session statuses are admitted as evidence, not ledger state', async () => {
  for (const status of [
    'initialized',
    'requires_payment',
    'fulfillment_processing',
    'fulfillment_complete',
    'rejected',
  ]) {
    const stored = [];
    const result = await invoke(request({}, { status }), {}, async (url, options) => {
      stored.push({ url: url.pathname, body: JSON.parse(options.body) });
      return Response.json('inserted');
    });
    assert.equal(result.statusCode, 202);
    assert.equal(stored.length, 1);
    assert.equal(stored[0].url, '/rest/v1/rpc/record_stripe_onramp_test_event');
    assert.equal(stored[0].body.p_status, status);
  }
});
test('Dev-only inbox SQL is excluded from canonical production migration history', async () => {
  const standardMigrations = new URL('../../../supabase/migrations/', import.meta.url);
  const names = await readdir(standardMigrations);
  assert.equal(
    names.some((name) => name.includes('stripe_onramp_test_event_inbox')),
    false,
  );
  for (const name of names.filter((name) => name.endsWith('.sql'))) {
    const sql = await readFile(new URL(name, standardMigrations), 'utf8');
    assert.doesNotMatch(
      sql,
      /(?:create\s+table|create\s+function)\s+(?:public\.)?(?:stripe_onramp_test_event_inbox|record_stripe_onramp_test_event)\b/i,
    );
  }
});
test('migration grants service-role narrow append and read, denies browsers, preserves exact replay handling', async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create role service_role bypassrls;
       create role authenticator noinherit; grant anon,authenticated,service_role to authenticator;
       alter default privileges grant all on tables to authenticator;
       alter default privileges grant execute on functions to authenticator;`,
    );
    await db.exec(
      await readFile(
        new URL(
          '../../../supabase/dev-migrations/20261216140000_stripe_onramp_test_event_inbox.sql',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    const args = ['evt_fixture', 'cos_fixture', 'fulfillment_complete', timestamp, 'a'.repeat(64)];
    const call = 'select public.record_stripe_onramp_test_event($1,$2,$3,$4,$5) as result';
    await db.exec('set role service_role');
    assert.equal((await db.query(call, args)).rows[0].result, 'inserted');
    assert.equal((await db.query(call, args)).rows[0].result, 'duplicate');
    await assert.rejects(
      db.query(call, [...args.slice(0, 4), 'b'.repeat(64)]),
      /identity conflict/,
    );
    await assert.rejects(
      db.exec("update public.stripe_onramp_test_event_inbox set provider_status='rejected'"),
      /permission denied/,
    );
    assert.equal(
      (await db.query('select count(*)::int as count from public.stripe_onramp_test_event_inbox'))
        .rows[0].count,
      1,
    );
    await db.exec('reset role; set role authenticated');
    await assert.rejects(db.query(call, args), /permission denied/);
    await assert.rejects(
      db.query('select * from public.stripe_onramp_test_event_inbox'),
      /permission denied/,
    );
    for (const role of ['anon','authenticator']) {
      await db.exec('reset role; set role ' + role);
      await assert.rejects(db.query(call, args), /permission denied/);
      await assert.rejects(db.query('select * from public.stripe_onramp_test_event_inbox'), /permission denied/);
    }
  } finally {
    await db.close();
  }
});


test('TEST inbox migration rejects unexpected default and inherited ACLs atomically', async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(new URL(
      '../../../supabase/dev-migrations/20261216140000_stripe_onramp_test_event_inbox.sql', import.meta.url), 'utf8');
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create role authenticator noinherit; grant anon,authenticated,service_role to authenticator;
      create role unexpected_acl; grant unexpected_acl to authenticated;`);
    for (const [grant, revoke] of [
      ['execute on functions', 'execute on functions'],
      ['insert on tables', 'insert on tables'],
    ]) {
      await db.exec('alter default privileges grant ' + grant + ' to unexpected_acl');
      await assert.rejects(db.exec(migration), /unsafe Onramp TEST inbox ACL/);
      await db.exec('rollback');
      const objects = await db.query(`select to_regclass('public.stripe_onramp_test_event_inbox') as inbox,
        to_regprocedure('public.record_stripe_onramp_test_event(text,text,text,bigint,text)') as rpc`);
      assert.deepEqual(objects.rows[0], { inbox: null, rpc: null });
      await db.exec('alter default privileges revoke ' + revoke + ' from unexpected_acl');
    }
    // Also deny a role with no relationship to a runtime principal: a direct
    // unexpected default grant is not acceptable on this definer function.
    await db.exec('revoke unexpected_acl from authenticated; alter default privileges grant execute on functions to unexpected_acl');
    await assert.rejects(db.exec(migration), /unsafe Onramp TEST inbox ACL/);
    await db.exec('rollback');
    await db.exec('alter default privileges revoke execute on functions from unexpected_acl');
    await db.exec('grant service_role to authenticated with inherit false, set true');
    const assumption = await db.query("select pg_has_role('authenticated','service_role','USAGE') as inherited, pg_has_role('authenticated','service_role','SET') as assumable");
    assert.deepEqual(assumption.rows[0], { inherited: false, assumable: true });
    await assert.rejects(db.exec(migration), /unsafe Onramp TEST inbox ACL/);
    await db.exec('rollback');
    const absentAfterRoleGrant = await db.query("select to_regclass('public.stripe_onramp_test_event_inbox') as inbox");
    assert.equal(absentAfterRoleGrant.rows[0].inbox, null);
    await db.exec('revoke service_role from authenticated');
    // The append RPC must not be bypassed by assuming the inbox owner.
    await db.exec('grant postgres to service_role with inherit false, set true');
    const ownerPath = await db.query("select pg_has_role('service_role','postgres','USAGE') as inherited, pg_has_role('service_role','postgres','SET') as assumable");
    assert.deepEqual(ownerPath.rows[0], { inherited: false, assumable: true });
    await assert.rejects(db.exec(migration), /unsafe Onramp TEST inbox ACL/);
    await db.exec('rollback');
    const absentAfterOwnerGrant = await db.query(`select
      to_regclass('public.stripe_onramp_test_event_inbox') as inbox,
      to_regprocedure('public.record_stripe_onramp_test_event(text,text,text,bigint,text)') as rpc`);
    assert.deepEqual(absentAfterOwnerGrant.rows[0], { inbox: null, rpc: null });
    await db.exec('revoke postgres from service_role');
    await db.exec(migration);
    const acl = await db.query("select has_function_privilege('unexpected_acl','public.record_stripe_onramp_test_event(text,text,text,bigint,text)','execute') as allowed");
    assert.equal(acl.rows[0].allowed, false);
  } finally {
    await db.close();
  }
});
