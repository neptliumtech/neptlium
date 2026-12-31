import test from 'node:test';
import assert from 'node:assert/strict';
import { AlchemyInboxConsumer } from '../dist/alchemy-inbox-consumer.js';
import { BASE_MAINNET_USDC_CONTRACT } from '../dist/alchemy-observer.js';
import { processStoredWebhook } from '../dist/webhook-assurance.js';

const txHash = `0x${'1'.repeat(64)}`;
const secondHash = '0x' + '5'.repeat(64);
const blockHash = `0x${'2'.repeat(64)}`;
const sender = `0x${'3'.repeat(40)}`;
const recipient = `0x${'4'.repeat(40)}`;
const payload = {
  id: 'event-1',
  webhookId: 'wh_1',
  type: 'ADDRESS_ACTIVITY',
  createdAt: '2026-11-11T00:00:00Z',
  event: { network: 'BASE_MAINNET', activity: [{ hash: txHash }] },
};
const config = {
  rpcUrl: 'https://base-mainnet.g.alchemy.com/v2/test-only',
  supabaseUrl: 'https://udghxwlhztwxvkjaefjh.supabase.co',
  serviceRoleKey: 'fixture',
  webhookId: 'wh_1',
};
function fixture({
  wrongChain = false,
  regress = false,
  testnet = false,
  mutate = () => {},
  separateBlocks = false,
  competingFork = false,
  changeBlock = () => {},
  changeReceipt = () => {},
  reorg = false,
  routeChanges = {},
  routes = [
    {
      id: '11111111-aaaa-4000-8000-aaaaaaaaaaaa',
      funding_intent_id: '22222222-aaaa-4000-8000-aaaaaaaaaaaa',
      treasury_destination_id: '33333333-aaaa-4000-8000-aaaaaaaaaaaa',
      status: 'active',
      environment: testnet ? 'test' : 'live',
      network: testnet ? 'BASE-SEPOLIA' : 'BASE',
      asset: 'USDC',
      deposit_address: recipient,
      memo_or_tag: null,
      ...routeChanges,
    },
  ],
} = {}) {
  const calls = [];
  let blockReads = 0;
  const request = async (url, init = {}) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
    if (String(url).includes('/deposit_routes?')) return Response.json(routes);
    const body = JSON.parse(init.body);
    let result;
    switch (body.method) {
      case 'eth_chainId':
        result = wrongChain ? '0x1' : testnet ? '0x14a34' : '0x2105';
        break;
      case 'eth_blockNumber':
        result = regress && blockReads ? '0x14' : '0x15';
        break;
      case 'eth_getBlockByNumber':
        assert.equal(body.params[1], false);
        blockReads++;
        result = {
          number: body.params[0],
          hash:
            body.params[0] === '0x11' || (competingFork && blockReads === 2)
              ? '0x' + '6'.repeat(64)
              : reorg
                ? secondHash
                : blockHash,
          transactions: body.params[0] === '0x11' ? [secondHash] : [txHash, secondHash],
        };
        changeBlock(result);
        break;
      case 'eth_getTransactionReceipt':
        result = {
          transactionHash: txHash,
          blockHash,
          blockNumber: '0x10',
          status: '0x1',
          logs: [
            {
              address: testnet
                ? '0x036cbd53842c5426634e7929541ec2318f3dcf7e'
                : BASE_MAINNET_USDC_CONTRACT,
              transactionHash: txHash,
              blockHash,
              blockNumber: '0x10',
              logIndex: '0x0',
              data: `0x${1000000n.toString(16).padStart(64, '0')}`,
              topics: [
                '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
                `0x${sender.slice(2).padStart(64, '0')}`,
                `0x${recipient.slice(2).padStart(64, '0')}`,
              ],
            },
          ],
        };
        break;
      default:
        assert.fail(`Unexpected RPC ${body.method}`);
    }
    if (body.method === 'eth_getTransactionReceipt') {
      result.transactionHash = body.params[0];
      result.transactionIndex = body.params[0] === txHash || separateBlocks ? '0x0' : '0x1';
      if (competingFork && body.params[0] !== txHash) result.blockHash = '0x' + '6'.repeat(64);
      if (separateBlocks && body.params[0] !== txHash) {
        result.blockNumber = '0x11';
        result.blockHash = '0x' + '6'.repeat(64);
      }
      changeReceipt(result);
      const { transactionHash, blockHash, blockNumber, transactionIndex } = result;
      Object.assign(result.logs[0], { transactionHash, blockHash, blockNumber, transactionIndex });
      mutate(result.logs);
    }
    return Response.json({ jsonrpc: '2.0', id: 1, result });
  };
  return {
    calls,
    request,
    consumer: new AlchemyInboxConsumer(testnet ? sandbox : config, request),
  };
}

test('receipt and governed route establish exact noncanonical USDC observation, never a ledger action', async () => {
  const { consumer, calls } = fixture();
  let disposition;
  let renewals = 0;
  const store = {
    claim: async () => ({ acquired: true, state: 'processing', token: 'fence', payload }),
    finish: async (_scope, _token, value) => {
      disposition = value;
    },
    fail: async () => assert.fail('unexpected'),
    renew: async () => {
      renewals++;
    },
  };
  await processStoredWebhook(
    store,
    { provider: 'alchemy', environment: 'live', providerEventId: payload.id },
    { webhookId: 'wh_1', resolve: (value, renew) => consumer.resolve(value, renew) },
  );
  const [evidence] = disposition.observations;
  assert.equal(evidence.rawAtomicAmount, '1000000');
  assert.equal(evidence.confirmations, 6);
  assert.equal(evidence.canonical, false);
  assert.equal(evidence.finalityState, 'CONFIRMING');
  assert.equal(evidence.recipient, recipient);
  assert.equal(evidence.fundingIntentId, '22222222-aaaa-4000-8000-aaaaaaaaaaaa');
  assert.equal(renewals, 7); // Includes the closing head check under lease.
  assert.doesNotMatch(JSON.stringify(calls), /eth_send|ledger_|settle|make_funding_available/);
});

test('wrong chain, reorg and ambiguous routes reject; unrelated transfers stay unattributed', async () => {
  for (const options of [
    { wrongChain: true },
    { reorg: true },
    { routes: [{ id: 'a' }, { id: 'b' }] },
  ])
    await assert.rejects(() => fixture(options).consumer.resolve(payload));
  assert.deepEqual(await fixture({ routes: [] }).consumer.resolve(payload), []);
  assert.throws(() => new AlchemyInboxConsumer({ ...config, rpcUrl: 'https://attacker.example' }));
});

test('missing Alchemy resolver never marks an inbox event processed', async () => {
  let failures = 0;
  await assert.rejects(() =>
    processStoredWebhook(
      {
        claim: async () => ({ acquired: true, state: 'processing', token: 'fence', payload }),
        finish: async () => assert.fail('consumer unavailable'),
        fail: async () => {
          failures++;
        },
      },
      { provider: 'alchemy', environment: 'live', providerEventId: payload.id },
    ),
  );
  assert.equal(failures, 1);
});

test('malformed or duplicate USDC evidence cannot establish attribution', async () => {
  for (const mutate of [
    ([log]) => {
      log.topics[1] = log.topics[1].replace('0x0', '0xf');
    },
    ([log]) => {
      log.topics[2] = log.topics[2].replace('0x0', '0xf');
    },
    ([log]) => {
      log.removed = 'false';
    },
    ([log]) => {
      log.logIndex = '0x00';
    },
    ([log]) => {
      log.topics = {};
    },
    ([log]) => {
      log.topics[1] = [log.topics[1]];
    },
    ([log]) => {
      log.data = [log.data];
    },
    ([log]) => {
      log.logIndex = [log.logIndex];
    },
    ([log]) => {
      log.transactionHash = [txHash];
    },
    ([log]) => {
      log.blockHash = 42;
    },
    (logs) => logs.push({ ...logs[0], address: sender }),
    (logs) => logs.unshift({ ...logs[0], topics: [] }),
    (logs) => logs.push(structuredClone(logs[0])),
  ]) {
    const { consumer } = fixture({ mutate });
    await assert.rejects(consumer.resolve(payload), { code: 'provider_response_invalid' });
  }
});

test('log index is unique across transactions in a block but reusable in another block', async () => {
  const batch = structuredClone(payload);
  batch.event.activity.push({ hash: '0x' + '5'.repeat(64) });
  await assert.rejects(fixture().consumer.resolve(batch), { code: 'provider_response_invalid' });
  assert.equal((await fixture({ separateBlocks: true }).consumer.resolve(batch)).length, 2);
});

const sandbox = {
  ...config,
  rail: 'TEST',
  rpcUrl: 'https://base-sepolia.g.alchemy.com/v2/test-only',
  supabaseUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
};
test('Base Sepolia evidence cannot read live routes or enter live recovery', async () => {
  const { normalizeAlchemyObservation } = await import('../dist/alchemy-observer.js');
  const { consumer, calls } = fixture({ testnet: true });
  const event = structuredClone(payload);
  event.event.network = 'BASE_SEPOLIA';
  const [observation] = await consumer.resolve(event);
  assert.equal(observation.chainId, 84532);
  assert.equal(normalizeAlchemyObservation(observation, 'TEST').environment, 'TEST');
  assert.throws(() => normalizeAlchemyObservation(observation, 'LIVE'));
  assert.ok(
    calls.some((call) => call.url.includes('environment=eq.test&network=eq.BASE-SEPOLIA&')),
  );
  assert.throws(() => consumer.recover());
  await assert.rejects(consumer.resolve(payload));
  await assert.rejects(fixture({ testnet: true, wrongChain: true }).consumer.resolve(event));
  assert.throws(
    () => new AlchemyInboxConsumer({ ...sandbox, supabaseUrl: 'https://other.invalid' }),
  );
  for (const rpcUrl of [
    config.rpcUrl,
    'https://example.invalid/base-sepolia.g.alchemy.com/v2/key',
    'https://base-sepolia.g.alchemy.com:444/v2/key',
    'https://base-sepolia.g.alchemy.com/v2/key?debug=true',
  ])
    assert.throws(() => new AlchemyInboxConsumer({ ...sandbox, rpcUrl }));
});

test('receipt and log must identify the transaction at its actual block position', async () => {
  for (const options of [
    {
      changeBlock: (block) => {
        delete block.transactions;
      },
    },
    {
      changeBlock: (block) => {
        block.transactions = [secondHash, txHash];
      },
    },
    {
      changeBlock: (block) => {
        block.transactions = [[txHash]];
      },
    },
    {
      mutate: ([log]) => {
        log.transactionIndex = '0x1';
      },
    },
    ...[undefined, 0, '0x00', '0x2', '0x20000000000000'].map((index) => ({
      changeReceipt: (receipt) => {
        receipt.transactionIndex = index;
      },
    })),
  ]) {
    const { consumer, calls } = fixture(options);
    await assert.rejects(consumer.resolve(payload), { code: 'provider_response_invalid' });
    assert.equal(
      calls.some(({ url }) => url.includes('/deposit_routes?')),
      false,
    );
  }
});

test('a fork change between receipts invalidates the entire batch', async () => {
  const batch = structuredClone(payload);
  batch.event.activity.push({ hash: secondHash });
  const mutate = ([log]) => {
    log.logIndex = log.transactionIndex;
  };
  assert.equal((await fixture({ mutate }).consumer.resolve(batch)).length, 2);
  await assert.rejects(fixture({ mutate, competingFork: true }).consumer.resolve(batch), {
    code: 'provider_response_invalid',
  });
});

test('live observation rejects cross-project credentials before any request', () => {
  for (const supabaseUrl of [
    sandbox.supabaseUrl,
    config.supabaseUrl + '.invalid',
    'http://localhost',
  ]) {
    assert.throws(() => new AlchemyInboxConsumer({ ...config, supabaseUrl }), {
      code: 'provider_response_invalid',
    });
  }
});

test('a response must prove the exact route without an unobservable memo', async () => {
  for (const routeChanges of [
    { environment: 'test' },
    { network: 'BASE-SEPOLIA' },
    { asset: 'ETH' },
    { deposit_address: sender },
    { memo_or_tag: 'required' },
    { memo_or_tag: undefined },
    { id: 42 },
    { funding_intent_id: [] },
    { treasury_destination_id: 'missing' },
    { status: 'revoked' },
  ]) {
    await assert.rejects(fixture({ routeChanges }).consumer.resolve(payload), {
      code: 'provider_response_invalid',
    });
  }
});

test('a reorg during route lookup invalidates even a single transaction', async () => {
  const { consumer, calls } = fixture({ competingFork: true });
  await assert.rejects(consumer.resolve(payload), { code: 'provider_response_invalid' });
  assert.ok(calls.some(({ url }) => url.includes('/deposit_routes?')));
  assert.equal(calls.at(-1).body.method, 'eth_getBlockByNumber');
});

async function storedEvidence() {
  const { normalizeAlchemyObservation } = await import('../dist/alchemy-observer.js');
  return (await fixture().consumer.resolve(payload)).map((row) =>
    normalizeAlchemyObservation(row, 'LIVE'),
  );
}

test('rechecks processed evidence without replaying delivery or replacing the original record', async () => {
  const previous = await storedEvidence();
  previous[0].confirmations = 2;
  const { calls, consumer } = fixture();
  const result = await consumer.recheck(payload, previous);
  assert.equal(result.state, 'REOBSERVED');
  assert.equal(result.canonical, false);
  assert.equal(result.observations[0].confirmations, 6);
  assert.equal(previous[0].confirmations, 2);
  assert.doesNotMatch(JSON.stringify(calls), /provider_webhook|ledger_|eth_send/);
});

test('prior block replacement, route changes, missing logs and head regression require review', async () => {
  const [original] = await storedEvidence();
  for (const [options, patch] of [
    [{}, { blockHash: secondHash }],
    [{}, { confirmations: 7 }],
    [{}, { fundingIntentId: original.depositRouteId }],
    [{ routes: [] }, {}],
    [
      {
        mutate: ([log]) => {
          log.data = '0x' + '1'.repeat(64);
        },
      },
      {},
    ],
  ]) {
    const result = await fixture(options).consumer.recheck(payload, [{ ...original, ...patch }]);
    assert.deepEqual(result, { state: 'REVIEW_REQUIRED', canonical: false });
  }
});

test('rechecks reject cross-scope and duplicate baselines and propagate lease failures', async () => {
  const [original] = await storedEvidence();
  const { consumer, calls } = fixture();
  for (const previous of [[], [original, original], [{ ...original, environment: 'TEST' }]]) {
    await assert.rejects(consumer.recheck(payload, previous), {
      code: 'provider_response_invalid',
    });
  }
  await assert.rejects(
    consumer.recheck(payload, [original], async () => {
      throw new Error('lost lease');
    }),
    /lost lease/,
  );
  assert.equal(calls.length, 0);
});

import { recoverAlchemyBatch } from '../dist/alchemy-recovery.js';
import { createHmac, createHash } from 'node:crypto';
import { buildApp } from '../dist/app.js';
import { loadConfig } from '../dist/config.js';
const workerEnv = {
  NODE_ENV: 'production',
  ENABLE_MAINNET: 'true',
  ALCHEMY_ENVIRONMENT: 'production',
  ALCHEMY_RPC_URL: config.rpcUrl,
  ALCHEMY_API_KEY: 'test-only',
  ALCHEMY_WEBHOOK_ID: config.webhookId,
  SUPABASE_URL: config.supabaseUrl,
  SUPABASE_SERVICE_ROLE_KEY: config.serviceRoleKey,
  SUPABASE_ANON_KEY: 'fixture-anon',
};
const due = { provider: 'alchemy', environment: 'live', provider_event_id: payload.id };

test('signed delivery, durable duplicate handling and scoped worker use one inbox identity', async (t) => {
  const chain = fixture();
  let row,
    finish,
    renewals = 0,
    claims = 0;
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const request = async (url, init) => {
    if (url === config.rpcUrl || url.includes('/deposit_routes?')) return chain.request(url, init);
    assert.ok(url.startsWith(config.supabaseUrl + '/rest/v1/'));
    assert.equal(init.redirect, 'error');
    const args = init.body && JSON.parse(init.body);
    if (url.endsWith('/provider_webhook_inbox')) {
      if (row) return new Response(null, { status: 409 });
      row = args;
      return new Response(null, { status: 201 });
    }
    if (url.includes('/provider_webhook_inbox?'))
      return Response.json([{ payload_digest: row.payload_digest }]);
    if (url.endsWith('/due_scoped_provider_webhooks_v2')) {
      assert.deepEqual(args, { p_limit: 2, p_provider: 'alchemy', p_environment: 'live' });
      return Response.json(finish ? [] : [due]);
    }
    assert.equal(args.p_provider_event_id, row.provider_event_id);
    assert.equal(args.p_environment, 'live');
    assert.equal(args.p_provider, 'alchemy');
    if (url.endsWith('/claim_provider_webhook_v2')) {
      claims++;
      return Response.json({
        state: 'processing',
        acquired: true,
        token: 'lease',
        payload: row.payload,
      });
    }
    assert.equal(args.p_token, 'lease');
    if (url.endsWith('/renew_provider_webhook_v2')) {
      renewals++;
      return Response.json({ state: 'processing' });
    }
    if (url.endsWith('/finish_provider_webhook_v2')) {
      finish = args.p_disposition;
      return Response.json({ state: 'processed' });
    }
    assert.fail('unexpected RPC');
  };
  globalThis.fetch = request;
  const signingKey = 'fixture-signing-key';
  const app = await buildApp({
    config: loadConfig({ ...workerEnv, NODE_ENV: 'test', ALCHEMY_WEBHOOK_SIGNING_KEY: signingKey }),
  });
  const deliver = (bytes) =>
    app.inject({
      method: 'POST',
      url: '/v1/webhooks/alchemy',
      payload: bytes,
      headers: {
        'x-alchemy-signature': createHmac('sha256', signingKey).update(bytes).digest('hex'),
      },
    });
  const raw = Buffer.from(JSON.stringify(payload, null, 2) + '\n');
  assert.equal((await deliver(raw)).statusCode, 200);
  assert.equal(row.payload_digest, createHash('sha256').update(raw).digest('hex'));
  assert.equal((await deliver(raw)).json().duplicate, true);
  assert.equal((await deliver(Buffer.from(JSON.stringify(payload)))).statusCode, 409);
  assert.equal(claims, 0);
  assert.deepEqual(await recoverAlchemyBatch(workerEnv, 2, request), {
    processed: 1,
    failed: 0,
    deferred: 0,
  });
  assert.equal(finish.action, 'evidence_recorded');
  assert.equal(finish.observations.length, 1);
  assert.equal(finish.observations[0].canonical, false);
  assert.equal(finish.observations[0].rawAtomicAmount, '1000000');
  assert.ok(renewals > 0);
  assert.equal((await recoverAlchemyBatch(workerEnv, 2, request)).processed, 0);
  assert.equal(claims, 1);
});

test('worker rejects another provider, environment or malformed event before any claim', async () => {
  for (const patch of [
    { provider: 'stripe' },
    { provider: 'circle' },
    { environment: 'test' },
    { provider_event_id: '' },
  ]) {
    let calls = 0;
    await assert.rejects(
      recoverAlchemyBatch(workerEnv, 2, async () => {
        calls++;
        return Response.json([due, { ...due, ...patch }]);
      }),
      { code: 'webhook_inbox_unavailable' },
    );
    assert.equal(calls, 1);
  }
  for (const patch of [
    { NODE_ENV: 'development' },
    { SUPABASE_URL: sandbox.supabaseUrl },
    { ALCHEMY_WEBHOOK_ID: '' },
    { VERCEL_ENV: 'preview' },
  ]) {
    let calls = 0;
    await assert.rejects(
      recoverAlchemyBatch({ ...workerEnv, ...patch }, 1, async () => {
        calls++;
      }),
    );
    assert.equal(calls, 0);
  }
});

test('a mismatched claimed event cannot trigger RPC resolution or completion', async () => {
  let failed = false;
  await assert.rejects(
    processStoredWebhook(
      {
        claim: async () => ({ acquired: true, state: 'processing', token: 'lease', payload }),
        fail: async () => {
          failed = true;
        },
        finish: async () => assert.fail('unexpected completion'),
      },
      { provider: 'alchemy', environment: 'live', providerEventId: 'another' },
      {
        webhookId: config.webhookId,
        resolve: async () => assert.fail('unexpected resolution'),
      },
    ),
    { code: 'invalid_webhook' },
  );
  assert.equal(failed, true);
});

test('a re-mined receipt cannot replace conflicting signed activity or a removed duplicate', async () => {
  for (const item of [
    { blockNum: '0xff' },
    { log: { removed: true } },
    { log: { blockHash: secondHash } },
    { log: { transactionHash: secondHash } },
    { log: { blockNumber: '0xff' } },
  ]) {
    const event = { ...payload.event, activity: [{ hash: txHash }, { hash: txHash, ...item }] };
    await assert.rejects(fixture().consumer.resolve({ ...payload, event }), {
      code: 'provider_response_invalid',
    });
  }
  await assert.rejects(fixture({ regress: true }).consumer.resolve(payload), {
    code: 'provider_response_invalid',
  });
});

test('operator recheck reads a single processed delivery, reports drift and never exports customer evidence', async () => {
  const [evidence] = await storedEvidence();
  const id = '22222222-aaaa-4000-8000-aaaaaaaaaaaa';
  const baseline = {
    id,
    provider: 'alchemy',
    environment: 'live',
    processing_state: 'processed',
    provider_event_id: payload.id,
    signature_verified_at: payload.createdAt,
    processed_at: payload.createdAt,
    payload,
    rows: [
      {
        inbox_id: id,
        environment: 'live',
        tx_hash: txHash,
        log_index: evidence.logIndex,
        evidence,
      },
    ],
  };
  let snapshot;
  const { request, calls } = fixture();
  const consumer = new AlchemyInboxConsumer(config, async (url, init) => {
    if (!url.includes('provider_webhook_inbox?')) return request(url, init);
    assert.equal(init.method ?? 'GET', 'GET');
    assert.equal(init.redirect, 'error');
    assert.equal(new URL(url).searchParams.get('provider_event_id'), 'eq.' + payload.id);
    return Response.json(snapshot);
  });
  for (const invalid of [
    [],
    [baseline, baseline],
    ...[
      { environment: 'test' },
      { provider: 'stripe' },
      { processing_state: 'failed' },
      { rows: [] },
      { payload: { ...payload, id: 'other' } },
      { signature_verified_at: null },
      { rows: [{ ...baseline.rows[0], inbox_id: 'other' }] },
      { rows: [{ ...baseline.rows[0], log_index: 999 }] },
    ].map((patch) => [{ ...baseline, ...patch }]),
  ]) {
    snapshot = invalid;
    await assert.rejects(consumer.reconcileStored(payload.id));
  }
  assert.equal(calls.length, 0);
  snapshot = [baseline];
  assert.deepEqual(await consumer.reconcileStored(payload.id), {
    state: 'REOBSERVED',
    canonical: false,
    count: 1,
  });
  evidence.confirmations = 99;
  assert.deepEqual(await consumer.reconcileStored(payload.id), {
    state: 'REVIEW_REQUIRED',
    canonical: false,
    count: 1,
  });
});

test('finalized Base scan distinguishes missing and conflicting evidence without manufacturing inbox events', async () => {
  const [evidence] = await storedEvidence();
  const { request } = fixture();
  const readRpc = async (method, params) =>
    (await (await request(config.rpcUrl, { body: JSON.stringify({ method, params }) })).json())
      .result;
  const receipt = await readRpc('eth_getTransactionReceipt', [txHash]);
  const log = { ...receipt.logs[0], removed: false };
  const route = {
    id: evidence.depositRouteId,
    deposit_address: recipient,
    memo_or_tag: null,
    funding_intent_id: evidence.fundingIntentId,
    treasury_destination_id: evidence.treasuryDestinationId,
  };
  async function scan({
    stored = [{ evidence }],
    logs = [log],
    drift = false,
    fork = false,
    finalized = '0x15',
    partial = false,
  } = {}) {
    let reads = 0,
      anchors = 0;
    const worker = new AlchemyInboxConsumer(config, async (url, init) => {
      const u = new URL(url);
      if (u.pathname.endsWith('provider_observation_evidence_v2') || u.searchParams.has('id')) {
        assert.equal(init.method ?? 'GET', 'GET');
        const items = u.searchParams.has('id')
          ? [drift && reads++ ? { ...route, deposit_address: sender } : route]
          : stored;
        return Response.json(items, {
          headers: { 'content-range': partial ? '0-0/2' : items.length ? '0-0/1' : '*/0' },
        });
      }
      if (init.body) {
        const { method, params } = JSON.parse(init.body);
        const response = (result) => Response.json({ jsonrpc: '2.0', id: 1, result });
        if (method === 'eth_getLogs') {
          assert.equal(params[0].topics[2], log.topics[2]);
          assert.equal(params[0].address, BASE_MAINNET_USDC_CONTRACT);
          return response(logs);
        }
        if (params[0] === 'finalized') return response({ number: finalized, hash: blockHash });
        if (params[0] === '0x12')
          return response({ number: '0x12', hash: fork && anchors++ ? secondHash : blockHash });
      }
      assert.ok(url === config.rpcUrl || u.pathname.endsWith('deposit_routes'));
      return request(url, init);
    });
    return worker.scanFinalized(route.id, 16, 18);
  }
  assert.deepEqual(await scan(), {
    state: 'NO_GAP_OBSERVED',
    checked: 1,
    missing: 0,
    conflicting: 0,
    canonical: false,
  });
  assert.deepEqual(await scan({ stored: [] }), {
    state: 'REVIEW_REQUIRED',
    checked: 1,
    missing: 1,
    conflicting: 0,
    canonical: false,
  });
  assert.equal(
    (await scan({ stored: [{ evidence: { ...evidence, blockHash: secondHash } }] })).conflicting,
    1,
  );
  assert.equal((await scan({ logs: [] })).checked, 0);
  for (const options of [
    { partial: true },
    { drift: true },
    { fork: true },
    { finalized: '0x11' },
    { logs: [log, log] },
    { logs: [{ ...log, removed: true }] },
    { logs: [{ ...log, data: secondHash }] },
  ])
    await assert.rejects(scan(options));
  await assert.rejects(fixture().consumer.scanFinalized(route.id, 1, 101));
  await assert.rejects(fixture({ testnet: true }).consumer.scanFinalized(route.id, 1, 2));
});
