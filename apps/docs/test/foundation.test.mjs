import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  loadPlatformCapabilities,
  normalizePlatformCapabilities,
} from '../app/platform-capabilities.mjs';

const root = resolve(import.meta.dirname, '..');
const page = readFileSync(resolve(root, 'app/page.tsx'), 'utf8');

const apiCapabilityContract = readFileSync(
  resolve(root, '../api/src/platform-capabilities.ts'),
  'utf8',
);

test('developer docs render the canonical capability contract instead of a local status table', () => {
  assert.match(page, /loadPlatformCapabilities/);
  assert.doesNotMatch(page, /const capabilityRows\\s*=/);
  assert.match(page, /AI does not create authority/);
  assert.match(apiCapabilityContract, /id: 'authority\\.organization_policy',[\\s\\S]*?state: 'planned'/);
  assert.match(apiCapabilityContract, /id: 'execution\\.agentic_capital',[\\s\\S]*?state: 'unavailable'/);
});

test('capability projection derives names and preserves only contract-backed states', () => {
  const snapshot = normalizePlatformCapabilities({
    contract_version: '2026-09-17',
    capabilities: [
      {
        id: 'intelligence.company_research',
        state: 'available',
        boundary: 'Public-source context only.',
        evidence: 'Source identity is retained.',
      },
      {
        id: 'future.new_capability',
        state: 'unexpected',
        boundary: 'Not yet classified.',
      },
    ],
  });

  assert.equal(snapshot.available, true);
  assert.equal(snapshot.contractVersion, '2026-09-17');
  assert.equal(snapshot.capabilities[0].name, 'Company Research');
  assert.equal(snapshot.capabilities[0].state, 'available');
  assert.equal(snapshot.capabilities[1].state, 'unknown');
  assert.equal(snapshot.capabilities[1].evidence, null);
  assert.equal('prerequisites' in snapshot.capabilities[0], false);
  assert.equal('lastVerified' in snapshot.capabilities[0], false);
});

test('missing or malformed capability contracts fail closed', () => {
  assert.deepEqual(normalizePlatformCapabilities(null), {
    available: false,
    contractVersion: null,
    capabilities: [],
  });
  assert.equal(
    normalizePlatformCapabilities({
      contract_version: 'v1',
      capabilities: [{ id: 'missing.boundary', state: 'available' }],
    }).available,
    false,
  );
  assert.equal(
    normalizePlatformCapabilities({ contract_version: 'v1', capabilities: [] }).available,
    false,
  );
});

test('capability loader uses a bounded, uncached, read-only request and fails closed', async () => {
  let requestedUrl;
  let requestedOptions;
  const snapshot = await loadPlatformCapabilities(async (url, options) => {
    requestedUrl = url;
    requestedOptions = options;
    return {
      ok: true,
      json: async () => ({
        contract_version: '2026-09-17',
        capabilities: [{ id: 'authority.organization_policy', state: 'planned', boundary: 'No active public authority.' }],
      }),
    };
  });

  assert.equal(requestedUrl, 'https://api.neptlium.com/v1/platform/capabilities');
  assert.equal(requestedOptions.method, 'GET');
  assert.equal(requestedOptions.cache, 'no-store');
  assert.ok(requestedOptions.signal);
  assert.equal(snapshot.capabilities[0].state, 'planned');

  const unavailable = await loadPlatformCapabilities(async () => ({ ok: false }));
  assert.equal(unavailable.available, false);
});

test('duplicate capability identifiers invalidate the complete snapshot', () => {
  const snapshot = normalizePlatformCapabilities({
    contract_version: 'v1',
    capabilities: [
      { id: 'same.capability', state: 'available', boundary: 'First.' },
      { id: 'same.capability', state: 'beta', boundary: 'Conflicting.' },
    ],
  });
  assert.equal(snapshot.available, false);
  assert.deepEqual(snapshot.capabilities, []);
});

test('capability loader converts transport failures into an unavailable snapshot', async () => {
  const snapshot = await loadPlatformCapabilities(async () => {
    throw new Error('private network detail must not escape');
  });
  assert.equal(snapshot.available, false);
  assert.deepEqual(snapshot.capabilities, []);
});

test('developer docs preserve one shared API boundary and contain no real secrets', () => {
  assert.match(page, /api\.neptlium\.com/);
  assert.match(page, /GET \/v1\/platform\/capabilities/);
  assert.doesNotMatch(page, /treasury-api\.neptlium\.com|pay-api\.neptlium\.com/);
  assert.doesNotMatch(page, /sk_live_|whsec_|service_role|private_key/i);
});

test('developer docs preserve the complete authority and financial-state sequences', () => {
  for (const step of ['Mandate', 'Authority check', 'Execution', 'Reconciliation', 'Record'])
    assert.match(page, new RegExp(step));
  for (const distinction of [
    'Unknown',
    'Provider observation',
    'Canonical ledger',
    'Settled',
    'Reconciled',
  ])
    assert.match(page, new RegExp(distinction));
});
