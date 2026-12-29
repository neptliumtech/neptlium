import { ApiError } from './errors.js';
import type { AuthenticatedPrincipal } from './authentication.js';
import type { IdentityPrincipalResolver } from './identity-principal.js';
import {
  observePrivyDevelopmentWalletQuorum,
  type PrivyObservationConfig,
} from './privy-wallet-observation.js';
import type {
  PrivyCustomerQuorumEvidence, PrivyQuorumExpectedBinding,
} from './privy-customer-quorum-evidence.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const DID = /^did:privy:[A-Za-z0-9_-]{1,128}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** Only a future, reviewed server-owned durable store may implement this reader. */
export interface PrivyCustomerBindingReader {
  findVerifiedDevelopmentBindings(scope: {
    principalId: string;
    supabaseSubject: string;
    appId: string;
  }): Promise<readonly PrivyQuorumExpectedBinding[]>;
}
function matches(value: unknown, re: RegExp): value is string {
  return typeof value === 'string' && re.test(value);
}
function unavailable() {
  return new ApiError(503, 'provider_wallet_unavailable', 'Customer wallet evidence is unavailable');
}
function conflict() {
  return new ApiError(409, 'provider_wallet_conflict', 'Customer wallet evidence does not match the approved binding');
}

/**
 * Source/synthetic-only integration coordinator, not an EmbeddedWalletProvider.
 * App mode, policy contents, exact provider contract, consent/recovery and
 * durable store implementation are unavailable; do not mount on HTTP.
 * No wallet IDs or policy IDs are accepted from an API/browser caller.
 */
export class PrivyCustomerBindingEvidence {
  private readonly config: PrivyObservationConfig;
  constructor(
    config: PrivyObservationConfig,
    private readonly resolver: IdentityPrincipalResolver,
    private readonly store: PrivyCustomerBindingReader,
    private readonly request: typeof fetch,
  ) {
    if (config.environment !== 'development' || !matches(config.appId, ID) ||
      typeof config.readOnlyAppSecret !== 'string' || !config.readOnlyAppSecret ||
      config.readOnlyAppSecret.trim() !== config.readOnlyAppSecret) throw unavailable();
    this.config = { ...config };
  }

  private async requireActivePrincipal(principal: AuthenticatedPrincipal) {
    let resolved: Awaited<ReturnType<IdentityPrincipalResolver['resolveActivePrincipal']>>;
    try {
      resolved = await this.resolver.resolveActivePrincipal('SUPABASE_AUTH', principal.providerSubject);
    } catch {
      throw unavailable();
    }
    if (!resolved || resolved.provider !== 'SUPABASE_AUTH' ||
      resolved.providerSubject !== principal.providerSubject || resolved.principal.status !== 'ACTIVE' ||
      resolved.principal.id !== principal.id) throw conflict();
  }

  private async binding(principal: AuthenticatedPrincipal): Promise<PrivyQuorumExpectedBinding> {
    let rows: readonly PrivyQuorumExpectedBinding[];
    try {
      rows = await this.store.findVerifiedDevelopmentBindings({
        principalId: principal.id, supabaseSubject: principal.providerSubject, appId: this.config.appId,
      });
    } catch {
      throw unavailable();
    }
    if (!Array.isArray(rows) || rows.length !== 1) throw conflict();
    const b = rows[0];
    if (!b || b.state !== 'verified' || b.environment !== 'development' ||
      b.appId !== this.config.appId || b.principalId !== principal.id ||
      b.supabaseSubject !== principal.providerSubject ||
      !matches(b.privyUserId, DID) || !matches(b.walletId, ID) || !matches(b.ownerQuorumId, ID) ||
      !matches(b.address, ADDRESS) || /^0x0{40}$/i.test(b.address) ||
      !Array.isArray(b.expectedPolicyIds) ||
      !Array.from(b.expectedPolicyIds).every(id => matches(id, ID)) ||
      new Set(b.expectedPolicyIds).size !== b.expectedPolicyIds.length) throw conflict();

    // Snapshot all relevant fields; no mutable references survive an await.
    return {
      environment: b.environment, state: b.state, appId: b.appId,
      principalId: b.principalId, supabaseSubject: b.supabaseSubject,
      privyUserId: b.privyUserId, walletId: b.walletId, ownerQuorumId: b.ownerQuorumId,
      address: b.address.toLowerCase(), expectedPolicyIds: [...b.expectedPolicyIds].sort(),
    };
  }

  async observe(principal: AuthenticatedPrincipal): Promise<PrivyCustomerQuorumEvidence> {
    if (!principal || principal.provider !== 'SUPABASE_AUTH' ||
      !matches(principal.id, UUID) || !matches(principal.providerSubject, UUID)) throw conflict();
    // Sole caller identity is the already authenticated API principal. Resolve
    // the active subject mapping before and after remote evidence collection.
    const authenticated = { ...principal };
    await this.requireActivePrincipal(authenticated);
    const before = await this.binding(authenticated);
    const evidence = await observePrivyDevelopmentWalletQuorum(
      this.config, authenticated, before, this.request,
    );
    const after = await this.binding(authenticated);
    await this.requireActivePrincipal(authenticated);
    if (JSON.stringify(before) !== JSON.stringify(after)) throw conflict();
    // No mapping to #300's customerCanSign attestation: owner quorum and
    // policy IDs do not prove authoritative policy, consent or signing rights.
    return evidence;
  }
}
