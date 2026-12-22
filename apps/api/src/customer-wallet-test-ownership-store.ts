import { createHash } from 'node:crypto';
import { ApiError } from './errors.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';
import type { CustomerWalletOwnershipStore, WalletChallenge } from './customer-wallet-ownership.js';

const DEV_SUPABASE_ORIGIN = 'https://ntbaoylcrwkowqqvzkno.supabase.co';
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const CHALLENGE_ID = /^[a-f0-9]{48}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const ID = /^[A-Za-z0-9:_-]{1,255}$/;
const ADDRESS = /^0x[0-9a-f]{40}$/;
const ZERO = /^0x0{40}$/;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.(\d{1,6}))?(?:Z|[+-]\d\d:\d\d)$/;
const MAX_RPC_RESPONSE_BYTES = 32_768;
const results = ['BOUND', 'CONFLICT', 'EXPIRED', 'CONSUMED', 'INACTIVE'] as const;
type Result = (typeof results)[number];

function matches(value: unknown, pattern: RegExp): value is string {
  return typeof value === 'string' && pattern.test(value);
}
function unavailable() {
  // PostgREST errors and network responses may contain private details.
  // A lost response does NOT certify commit; there is no blind retry.
  return new ApiError(503, 'financial_storage_unavailable', 'TEST wallet evidence storage is unavailable');
}
function invalid() {
  return new ApiError(409, 'provider_wallet_conflict', 'TEST wallet evidence does not match the expected record');
}
function timestamp(value: unknown, exactMilliseconds = true): string {
  if (typeof value !== 'string') throw invalid();
  const match = TIME.exec(value);
  if (!match || (exactMilliseconds && /[1-9]/.test((match[1] ?? '').slice(3)))) throw invalid();
  const local = Date.parse(value.slice(0, 19) + 'Z');
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0, 19) !== value.slice(0, 19) ||
    !Number.isFinite(milliseconds)) throw invalid();
  return new Date(milliseconds).toISOString();
}
function exactTime(value: string) {
  return timestamp(value) === value;
}
function requireChallenge(c: WalletChallenge) {
  if (
    !matches(c.id, CHALLENGE_ID) || !matches(c.principalId, UUID) ||
    !matches(c.provider, ID) || !matches(c.providerWalletId, ID) ||
    !matches(c.address, ADDRESS) || ZERO.test(c.address) ||
    c.chainId !== 84532 || c.environment !== 'TEST' ||
    !matches(c.subjectDigest, DIGEST) || !matches(c.nonce, DIGEST) ||
    !exactTime(c.issuedAt) || !exactTime(c.expiresAt) ||
    Date.parse(c.expiresAt) - Date.parse(c.issuedAt) !== 300_000
  ) throw invalid();
}
function parameters(c: WalletChallenge) {
  requireChallenge(c);
  return {
    p_id: c.id, p_principal: c.principalId, p_provider: c.provider,
    p_wallet: c.providerWalletId, p_address: c.address, p_chain: c.chainId,
    p_environment: c.environment, p_subject_digest: c.subjectDigest,
    p_nonce: c.nonce, p_issued: c.issuedAt, p_expires: c.expiresAt,
  };
}
function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
}
function challengeFromRow(value: unknown, id: string): WalletChallenge {
  const row = record(value);
  const c = {
    id: row.id, principalId: row.principal_id, provider: row.provider,
    providerWalletId: row.provider_wallet_id, address: row.address,
    chainId: row.chain_id, environment: row.environment, subjectDigest: row.subject_digest,
    nonce: row.nonce, issuedAt: timestamp(row.issued_at), expiresAt: timestamp(row.expires_at),
  } as WalletChallenge;
  requireChallenge(c);
  if (c.id !== id) throw invalid();
  if (row.consumed_at !== null) {
    const consumedAt = timestamp(row.consumed_at, false);
    if (Date.parse(consumedAt) < Date.parse(c.issuedAt) ||
        Date.parse(consumedAt) >= Date.parse(c.expiresAt)) throw invalid();
  }
  return c;
}

async function readBoundedRpcResponse(response: Response): Promise<string> {
  if (response.body === null) return '';
  const reader = response.body.getReader();
  // Bound application buffering by bytes, not decoded characters or an
  // untrusted Content-Length header. Do not decode or parse a partial body.
  const buffer = new Uint8Array(MAX_RPC_RESPONSE_BYTES);
  let size = 0;
  let exhausted = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        exhausted = true;
        break;
      }
      if (value.byteLength > MAX_RPC_RESPONSE_BYTES - size) throw unavailable();
      buffer.set(value, size);
      size += value.byteLength;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size));
  } finally {
    // Initiate cancellation before rejecting without waiting indefinitely for
    // upstream cleanup; a failed cancellation cannot certify a commit.
    if (!exhausted) void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

type TestStorageConfig = { environment: 'TEST'; devProjectUrl: string; serverKey: string };
type Rpc = 'issue_customer_wallet_test_challenge' | 'find_customer_wallet_test_challenge' |
  'consume_customer_wallet_test_challenge';

/**
 * Unmounted server-only RPC adapter for the existing Dev-only migration.
 * Pin the same exact Dev origin as Preview isolation. Trusted server assembly
 * must still verify the credential's role, deployment identity and migration.
 * This adapter does not verify signatures, provision wallets, or admit funding.
 */
export class SupabaseCustomerWalletTestOwnershipStore implements CustomerWalletOwnershipStore {
  private readonly origin: string;
  private readonly serverKey: string;
  constructor(
    config: TestStorageConfig,
    private readonly request: typeof fetch,
  ) {
    if (config.environment !== 'TEST' ||
      (config.devProjectUrl !== DEV_SUPABASE_ORIGIN &&
        config.devProjectUrl !== DEV_SUPABASE_ORIGIN + '/') ||
      typeof config.serverKey !== 'string' ||
      !/^sb_secret_[A-Za-z0-9_-]+$/.test(config.serverKey)) throw unavailable();
    this.origin = DEV_SUPABASE_ORIGIN;
    this.serverKey = config.serverKey;
  }

  private async rpc(name: Rpc, args: Record<string, unknown>) {
    try {
      const response = await this.request(this.origin + '/rest/v1/rpc/' + name, {
        method: 'POST',
        headers: {
          ...supabaseServerHeaders(this.serverKey),
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify(args),
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      });
      if (response.status !== 200 && response.status !== 204) {
        void response.body?.cancel().catch(() => undefined);
        throw unavailable();
      }
      const text = await readBoundedRpcResponse(response);
      return { status: response.status, value: text === '' ? undefined : JSON.parse(text) as unknown };
    } catch {
      throw unavailable();
    }
  }

  async issue(challenge: WalletChallenge): Promise<void> {
    const { status, value } = await this.rpc('issue_customer_wallet_test_challenge', parameters(challenge));
    if (!((status === 204 && value === undefined) || (status === 200 && value === null)))
      throw unavailable();
  }

  async find(id: string): Promise<WalletChallenge | null> {
    if (!matches(id, CHALLENGE_ID)) throw invalid();
    const { status, value } = await this.rpc('find_customer_wallet_test_challenge', { p_id: id });
    if (status !== 200 || !Array.isArray(value) || value.length > 1) throw unavailable();
    return value.length === 0 ? null : challengeFromRow(value[0], id);
  }

  async consumeAndBind(input: { challenge: WalletChallenge; authenticatedSubject: string; proofDigest: string }): Promise<Result> {
    const args = parameters(input.challenge);
    if (!matches(input.authenticatedSubject, UUID) || !matches(input.proofDigest, DIGEST) ||
      createHash('sha256').update(input.authenticatedSubject, 'utf8').digest('hex') !== input.challenge.subjectDigest)
      throw invalid();
    const { status, value } = await this.rpc('consume_customer_wallet_test_challenge', {
      ...args, p_authenticated_subject: input.authenticatedSubject, p_proof_digest: input.proofDigest,
    });
    // Only an exact RPC result from a successful transaction response is an
    // acknowledgment. Neither an HTTP status alone nor a JSON shape can bind.
    if (status !== 200 || typeof value !== 'string' || !results.some(r => r === value))
      throw unavailable();
    return value as Result;
  }
}
