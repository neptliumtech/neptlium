import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SupabaseCustomerWalletTestOwnershipStore } from '../dist/customer-wallet-test-ownership-store.js';

const subject = '22222222-2222-4222-8222-222222222222';
const hash = value => createHash('sha256').update(value).digest('hex');
const config = { environment: 'TEST', devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co', serverKey: 'sb_secret_test-fixture' };
const challenge = {
  id: '11'.repeat(24), principalId: '11111111-1111-4111-8111-111111111111',
  provider: 'privy', providerWalletId: 'wallet-fixture', address: '0x' + 'ab'.repeat(20),
  chainId: 84532, environment: 'TEST', subjectDigest: hash(subject), nonce: '22'.repeat(32),
  issuedAt: '2026-12-19T13:00:00.123Z', expiresAt: '2026-12-19T13:05:00.123Z',
};
const row = {
  id: challenge.id, principal_id: challenge.principalId, provider: challenge.provider,
  provider_wallet_id: challenge.providerWalletId, address: challenge.address,
  chain_id: challenge.chainId, environment: challenge.environment, subject_digest: challenge.subjectDigest,
  nonce: challenge.nonce, issued_at: '2026-12-19T14:00:00.123000+01:00',
  expires_at: '2026-12-19T13:05:00.123+00:00', consumed_at: null,
};
const proofDigest = hash('mock-proof-digest-only');
const consumeInput = { challenge, authenticatedSubject: subject, proofDigest };
const fixture = responder => {
  const calls = [];
  const store = new SupabaseCustomerWalletTestOwnershipStore(config, async (url, init) => {
    calls.push({ url, ...init, payload: JSON.parse(init.body) });
    return responder(url, init);
  });
  return { calls, store };
};
const reply = value => new Response(JSON.stringify(value), { status: 200 });
const invalid = { code: 'provider_wallet_conflict' };
const unavailable = { code: 'financial_storage_unavailable' };

test('isolated issue, find and consume map exact #306 RPC names and argument fields', async () => {
  const { calls, store } = fixture(url => url.endsWith('/issue_customer_wallet_test_challenge')
    ? new Response(null, { status: 204 }) : url.endsWith('/find_customer_wallet_test_challenge')
      ? reply([row]) : reply('BOUND'));
  await store.issue(challenge);
  assert.deepEqual(await store.find(challenge.id), challenge);
  assert.equal(await store.consumeAndBind(consumeInput), 'BOUND');
  const expected = {
    p_id: challenge.id, p_principal: challenge.principalId, p_provider: challenge.provider,
    p_wallet: challenge.providerWalletId, p_address: challenge.address, p_chain: 84532,
    p_environment: 'TEST', p_subject_digest: challenge.subjectDigest, p_nonce: challenge.nonce,
    p_issued: challenge.issuedAt, p_expires: challenge.expiresAt,
  };
  assert.deepEqual(calls.map(c => c.url), [
    'https://ntbaoylcrwkowqqvzkno.supabase.co/rest/v1/rpc/issue_customer_wallet_test_challenge',
    'https://ntbaoylcrwkowqqvzkno.supabase.co/rest/v1/rpc/find_customer_wallet_test_challenge',
    'https://ntbaoylcrwkowqqvzkno.supabase.co/rest/v1/rpc/consume_customer_wallet_test_challenge',
  ]);
  assert.deepEqual(calls[0].payload, expected);
  assert.deepEqual(calls[1].payload, { p_id: challenge.id });
  assert.deepEqual(calls[2].payload, { ...expected, p_authenticated_subject: subject, p_proof_digest: proofDigest });
  assert.ok(calls.every(c => c.method === 'POST' && c.redirect === 'error' &&
    c.headers.apikey === config.serverKey && !('authorization' in c.headers) && c.signal instanceof AbortSignal));
});
test('zero challenge matches returns null; explicit consumed row does not claim new proof', async () => {
  const { store } = fixture(() => reply([]));
  assert.equal(await store.find(challenge.id), null);
  const consumed = fixture(url => url.endsWith('/find_customer_wallet_test_challenge')
    ? reply([{ ...row, consumed_at: '2026-12-19T13:04:00.123456+00:00' }]) : reply('CONSUMED'));
  assert.deepEqual(await consumed.store.find(challenge.id), challenge);
  assert.equal(await consumed.store.consumeAndBind(consumeInput), 'CONSUMED');
});
test('issue permits JSON null and refuses fake acknowledgment', async () => {
  await fixture(() => reply(null)).store.issue(challenge);
  await assert.rejects(fixture(() => reply('BOUND')).store.issue(challenge), unavailable);
});
for (const result of ['CONFLICT', 'EXPIRED', 'CONSUMED', 'INACTIVE']) {
  test('preserves exact result: ' + result, async () => {
    assert.equal(await fixture(() => reply(result)).store.consumeAndBind(consumeInput), result);
  });
}
for (const value of ['bound', true, null, ['BOUND'], { result: 'BOUND' }]) {
  test('rejects ambiguous consumption: ' + JSON.stringify(value), async () => {
    await assert.rejects(fixture(() => reply(value)).store.consumeAndBind(consumeInput), unavailable);
  });
}
for (const patch of [
  { id: '33'.repeat(24) }, { principal_id: 'not-uuid' }, { chain_id: 1 }, { environment: 'LIVE' },
  { address: '0x' + '0'.repeat(40) }, { address: '0x' + 'AB'.repeat(20) }, { subject_digest: 'missing' },
  { issued_at: '2026-12-19T13:00:00.123456+00:00' }, { issued_at: '2026-02-30T13:00:00.123Z' },
  { expires_at: '2026-12-19T13:06:00.123Z' }, { consumed_at: undefined }, { consumed_at: row.expires_at },
]) {
  test('rejects malformed database record: ' + Object.keys(patch)[0] + ' ' + Object.values(patch)[0], async () => {
    await assert.rejects(fixture(() => reply([{ ...row, ...patch }])).store.find(challenge.id), invalid);
  });
}
test('ambiguous rows and non-array outputs fail closed', async () => {
  for (const value of [[row, row], null, row]) {
    await assert.rejects(fixture(() => reply(value)).store.find(challenge.id), unavailable);
  }
});
test('invalid input fails before any RPC: bad subject, malformed proof, wrong chain, invalid ID', async () => {
  const { calls, store } = fixture(() => reply('BOUND'));
  await assert.rejects(store.consumeAndBind({ ...consumeInput, authenticatedSubject: challenge.principalId }), invalid);
  await assert.rejects(store.consumeAndBind({ ...consumeInput, proofDigest: 'invalid' }), invalid);
  await assert.rejects(store.issue({ ...challenge, chainId: 1 }), invalid);
  await assert.rejects(store.find('../arbitrary-rpc'), invalid);
  assert.equal(calls.length, 0);
});
test('ambiguous lost commit acknowledgment and invalid responses safely fail without retry or secret leakage', async () => {
  for (const responder of [
    () => { throw new Error('secret raw provider detail'); },
    () => new Response('secret raw provider detail', { status: 500 }),
    () => new Response('not json', { status: 200 }),
    () => new Response(null, { status: 204 }),
  ]) {
    const { calls, store } = fixture(responder);
    await assert.rejects(store.consumeAndBind(consumeInput), error => {
      assert.equal(error.code, unavailable.code);
      assert.doesNotMatch(String(error), /secret raw provider detail|test-fixture/);
      return true;
    });
    assert.equal(calls.length, 1);
  }
});
test('configuration traps cannot cause credentials to be sent outside the verified origin', () => {
  for (const patch of [{ environment: 'LIVE' }, { devProjectUrl: 'http://ntbaoylcrwkowqqvzkno.supabase.co' },
    { devProjectUrl: 'https://user:pass@ntbaoylcrwkowqqvzkno.supabase.co' }, { devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co/path' },
    { devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co?x=1' }, { serverKey: ' ' }]) {
    assert.throws(() => new SupabaseCustomerWalletTestOwnershipStore({ ...config, ...patch }, () => {
      throw new Error('not called');
    }), unavailable);
  }
});

test('only canonical Dev origin and modern server-only key can configure the sensitive RPC adapter', () => {
  const forbidden = [
    { devProjectUrl: 'https://unapproved.supabase.co' },
    { devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co.attacker.example' },
    { devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co:444' },
    { devProjectUrl: 'https://ntbaoylcrwkowqqvzkno.supabase.co:443' },
    { devProjectUrl: ' https://ntbaoylcrwkowqqvzkno.supabase.co' },
    { serverKey: 'sb_publishable_fixture' },
    { serverKey: 'sb_secret_' },
    { serverKey: 'not-a-server-key' },
  ];
  for (const patch of forbidden) {
    assert.throws(() => new SupabaseCustomerWalletTestOwnershipStore({ ...config, ...patch }, () => {
      throw new Error('not called');
    }), unavailable, JSON.stringify(patch));
  }
});

function controlledResponse(chunks, status = 200) {
  let pulls = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      const chunk = chunks[pulls++];
      if (chunk === undefined) controller.close();
      else controller.enqueue(chunk);
    },
    cancel() { cancelled = true; },
  }, { highWaterMark: 0 });
  return {
    response: new Response(body, { status }),
    get pulls() { return pulls; },
    get cancelled() { return cancelled; },
  };
}

function sanitizedUnavailable(error) {
  assert.equal(error.code, unavailable.code);
  assert.equal(error.status, 503);
  assert.doesNotMatch(String(error), /private-provider-detail|test-fixture/);
  assert.equal(error.details, undefined);
  return true;
}

test('oversized streamed acknowledgment cancels at the byte boundary before reading the tail', async () => {
  const controlled = controlledResponse([
    Buffer.from('"BOUND"'),
    Buffer.alloc(32_768, ' '),
    Buffer.from('private-provider-detail'),
  ]);
  const { calls, store } = fixture(() => controlled.response);
  await assert.rejects(store.consumeAndBind(consumeInput), sanitizedUnavailable);
  assert.equal(controlled.cancelled, true);
  assert.equal(controlled.pulls, 2, 'must not read bytes after the oversized chunk');
  assert.equal(controlled.response.body.locked, false);
  assert.equal(calls.length, 1, 'unknown commit acknowledgment must never be retried');
});

test('RPC response bound is UTF-8 bytes, not decoded characters', async () => {
  // This otherwise valid row exceeds the byte cap while staying below the
  // character cap. The optional provider detail cannot become accepted data.
  const encoded = Buffer.from(JSON.stringify([{ ...row, note: 'é'.repeat(17_000) }]));
  assert.ok(encoded.byteLength > 32_768);
  assert.ok(encoded.toString('utf8').length < 32_768);
  const controlled = controlledResponse([encoded, Buffer.from('private-provider-detail')]);
  const { calls, store } = fixture(() => controlled.response);
  await assert.rejects(store.find(challenge.id), sanitizedUnavailable);
  assert.equal(controlled.cancelled, true);
  assert.equal(controlled.pulls, 1);
  assert.equal(calls.length, 1);
});

test('valid chunked acknowledgment at the exact byte limit remains accepted', async () => {
  const result = Buffer.from('"BOUND"');
  const controlled = controlledResponse([result, Buffer.alloc(32_768 - result.byteLength, ' ')]);
  assert.equal(await fixture(() => controlled.response).store.consumeAndBind(consumeInput), 'BOUND');
  assert.equal(controlled.cancelled, false);
  assert.equal(controlled.response.body.locked, false);
});

test('valid multibyte UTF-8 split across chunks is decoded after full bounded read', async () => {
  const encoded = Buffer.from(JSON.stringify([{ ...row, note: 'é' }]));
  const split = encoded.indexOf(Buffer.from('é')) + 1;
  const controlled = controlledResponse([encoded.subarray(0, split), encoded.subarray(split)]);
  assert.deepEqual(await fixture(() => controlled.response).store.find(challenge.id), challenge);
  assert.equal(controlled.cancelled, false);
});

test('malformed JSON, malformed UTF-8, and an interrupted response fail closed without leaking details', async () => {
  const invalidUtf8 = Buffer.from(JSON.stringify([{ ...row, note: 'private-provider-detail' }]));
  invalidUtf8[invalidUtf8.indexOf('private-provider-detail')] = 0xff;
  const interrupted = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from('[{"'));
      controller.error(new Error('private-provider-detail'));
    },
  });
  for (const response of [
    new Response('[{"private-provider-detail"', { status: 200 }),
    new Response(invalidUtf8, { status: 200 }),
    new Response(interrupted, { status: 200 }),
  ]) {
    const { calls, store } = fixture(() => response);
    await assert.rejects(store.find(challenge.id), sanitizedUnavailable);
    assert.equal(calls.length, 1);
    assert.equal(response.body.locked, false);
  }
});

test('denied RPC status cancels the unread body and cannot expose upstream details', async () => {
  const controlled = controlledResponse([Buffer.from('private-provider-detail')], 500);
  const { calls, store } = fixture(() => controlled.response);
  await assert.rejects(store.consumeAndBind(consumeInput), sanitizedUnavailable);
  assert.equal(controlled.cancelled, true);
  assert.equal(controlled.pulls, 0);
  assert.equal(calls.length, 1);
});
