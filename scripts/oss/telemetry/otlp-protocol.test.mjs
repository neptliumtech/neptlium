import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';

// An isolated OTLP/HTTP JSON contract prototype, not an installed OTel Collector.
// Exact allowlists are local to this lab and have no production tracing authority.
const allowed = new Set(['service.name', 'deployment.environment', 'http.request.method',
  'http.response.status_code', 'neptlium.operation']);
const sensitive = /(secret|token|password|authorization|cookie|email|account|user|address|apikey|api_key)/i;
const validServices = new Set(['neptlium-synthetic-api']);
const validOps = new Set(['synthetic.balance.read', 'synthetic.webhook.reject']);
const limits = { bytes: 16_384, attributes: 12, spans: 5 };
function attr(entries) {
  assert(Array.isArray(entries) && entries.length <= limits.attributes);
  const value = {};
  for (const item of entries) {
    assert.equal(typeof item.key, 'string');
    assert(allowed.has(item.key) && !sensitive.test(item.key), 'attribute not allowlisted');
    assert(item.value && typeof item.value.stringValue === 'string');
    assert(item.value.stringValue.length <= 64, 'unbounded high-cardinality attribute');
    assert(!Object.hasOwn(value, item.key), 'duplicate attribute');
    value[item.key] = item.value.stringValue;
  }
  return value;
}
function validate(body) {
  assert.equal(typeof body, 'object');
  assert(body && Array.isArray(body.resourceSpans) && body.resourceSpans.length === 1);
  const resource = body.resourceSpans[0];
  const metadata = attr(resource.resource?.attributes);
  assert(validServices.has(metadata['service.name']));
  assert.equal(metadata['deployment.environment'], 'synthetic');
  assert(Array.isArray(resource.scopeSpans) && resource.scopeSpans.length === 1);
  const spans = resource.scopeSpans[0].spans;
  assert(Array.isArray(spans) && spans.length > 0 && spans.length <= limits.spans);
  const observed = [];
  for (const span of spans) {
    assert.match(span.traceId, /^[0-9a-f]{32}$/);
    assert.match(span.spanId, /^[0-9a-f]{16}$/);
    assert(validOps.has(span.name));
    assert(/^\\d{1,20}$/.test(span.startTimeUnixNano));
    assert(/^\\d{1,20}$/.test(span.endTimeUnixNano));
    assert(BigInt(span.endTimeUnixNano) >= BigInt(span.startTimeUnixNano));
    const attributes = attr(span.attributes);
    assert.equal(attributes['neptlium.operation'], span.name);
    observed.push({ name: span.name, traceId: span.traceId });
  }
  return observed;
}
const pair = (key, stringValue) => ({ key, value: { stringValue } });
const good = () => ({ resourceSpans: [{
  resource: { attributes: [pair('service.name', 'neptlium-synthetic-api'),
    pair('deployment.environment', 'synthetic')] },
  scopeSpans: [{ spans: [{ name: 'synthetic.balance.read',
    traceId: '1'.repeat(32), spanId: '2'.repeat(16),
    startTimeUnixNano: '1000000000', endTimeUnixNano: '1000000123',
    attributes: [pair('neptlium.operation', 'synthetic.balance.read')] }] }],
}] });
async function withServer(fn) {
  const accepted = [];
  const server = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/v1/traces') {
      response.writeHead(404).end();
      return;
    }
    let raw = '';
    for await (const chunk of request) {
      raw += chunk.toString('utf8');
      if (Buffer.byteLength(raw) > limits.bytes) break;
    }
    try {
      assert(Buffer.byteLength(raw) <= limits.bytes);
      const observations = validate(JSON.parse(raw));
      accepted.push(...observations);
      response.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    } catch {
      response.writeHead(400, { 'content-type': 'application/json' }).end('{}');
    }
  });
  server.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const port = server.address().port;
    await fn(async payload => {
      const reply = await fetch('http://127.0.0.1:' + port + '/v1/traces', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return reply.status;
    }, accepted);
  } finally { await new Promise(resolve => server.close(resolve)); }
}
test('synthetic OTLP/HTTP JSON spans preserve bounded operation and trace correlation', async () => {
  await withServer(async (send, accepted) => {
    assert.equal(await send(good()), 200);
    assert.equal(accepted.length, 1);
    assert.equal(accepted[0].name, 'synthetic.balance.read');
  });
});
test('reject PII or secret attributes without partial accepting spans', async () => {
  await withServer(async (send, accepted) => {
    const candidate = good();
    candidate.resourceSpans[0].scopeSpans[0].spans[0].attributes.push(
      pair('authorization', 'synthetic-not-a-real-secret'));
    assert.equal(await send(candidate), 400);
    assert.equal(accepted.length, 0);
  });
});
test('reject unbounded event labels and malformed traces', async () => {
  await withServer(async (send, accepted) => {
    const candidate = good();
    candidate.resourceSpans[0].scopeSpans[0].spans[0].attributes.push(
      pair('http.request.method', 'X'.repeat(1000)));
    assert.equal(await send(candidate), 400);
    candidate.resourceSpans[0].scopeSpans[0].spans[0].traceId = 'not-a-trace';
    assert.equal(await send(candidate), 400);
    assert.equal(accepted.length, 0);
  });
});
