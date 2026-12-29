import { ApiError } from './errors.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';
import type { PrivyCustomerBindingReader } from './privy-customer-binding-evidence.js';
import type { PrivyQuorumExpectedBinding } from './privy-customer-quorum-evidence.js';

const DEV_ORIGIN = 'https://ntbaoylcrwkowqqvzkno.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const DID = /^did:privy:[A-Za-z0-9_-]{1,128}$/;
const ADDRESS = /^0x[0-9a-f]{40}$/;
const MAX_BYTES = 32768;
const unavailable = () => new ApiError(503, 'provider_wallet_unavailable', 'Privy binding evidence is unavailable');

/** Dev-only read adapter. Requires a separately reviewed, applied service-only
 * RPC; the adapter cannot create or verify records and is not mounted on HTTP.
 */
export class SupabasePrivyDevelopmentBindingReader implements PrivyCustomerBindingReader {
  constructor(
    private readonly config: { environment: 'development'; origin: string; serverKey: string },
    private readonly request: typeof fetch = fetch,
  ) {
    if (config.environment !== 'development' || config.origin !== DEV_ORIGIN ||
        !/^sb_secret_[A-Za-z0-9_-]+$/.test(config.serverKey)) throw unavailable();
  }

  async findVerifiedDevelopmentBindings(scope: {
    principalId: string; supabaseSubject: string; appId: string;
  }): Promise<readonly PrivyQuorumExpectedBinding[]> {
    if (!UUID.test(scope.principalId) || !UUID.test(scope.supabaseSubject) || !ID.test(scope.appId))
      throw unavailable();
    try {
      const response = await this.request(DEV_ORIGIN + '/rest/v1/rpc/read_verified_privy_development_bindings', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
        headers: { ...supabaseServerHeaders(this.config.serverKey), 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ p_principal: scope.principalId, p_subject: scope.supabaseSubject, p_app_id: scope.appId }),
      });
      if (response.status !== 200 || !response.body) throw unavailable();
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      let completed = false;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) { completed = true; break; }
          if (!(value instanceof Uint8Array) || value.byteLength > MAX_BYTES - size) throw unavailable();
          size += value.byteLength;
          chunks.push(value);
        }
      } finally {
        if (!completed) void reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const rows: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!Array.isArray(rows) || rows.length !== 1) throw unavailable();
      const b = rows[0] as Record<string, unknown>;
      if (!b || b.environment !== 'development' || b.state !== 'verified' ||
          b.principalId !== scope.principalId || b.supabaseSubject !== scope.supabaseSubject ||
          b.appId !== scope.appId || typeof b.privyUserId !== 'string' || !DID.test(b.privyUserId) ||
          typeof b.walletId !== 'string' || !ID.test(b.walletId) ||
          typeof b.ownerQuorumId !== 'string' || !ID.test(b.ownerQuorumId) ||
          typeof b.address !== 'string' || !ADDRESS.test(b.address) || /^0x0{40}$/.test(b.address) ||
          !Array.isArray(b.expectedPolicyIds) || b.expectedPolicyIds.length > 32 ||
          !b.expectedPolicyIds.every((id: unknown) => typeof id === 'string' && ID.test(id)) ||
          new Set(b.expectedPolicyIds).size !== b.expectedPolicyIds.length) throw unavailable();
      return [{
        environment: 'development', state: 'verified',
        principalId: scope.principalId, supabaseSubject: scope.supabaseSubject,
        appId: scope.appId, privyUserId: b.privyUserId,
        walletId: b.walletId, ownerQuorumId: b.ownerQuorumId,
        address: b.address, expectedPolicyIds: [...b.expectedPolicyIds],
      }];
    } catch { throw unavailable(); }
  }
}
