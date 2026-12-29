import { ApiError } from './errors.js';
import type { PrivyCustomerBindingReader } from './privy-customer-binding-evidence.js';
import type { PrivyQuorumExpectedBinding } from './privy-customer-quorum-evidence.js';

/** Fail-closed until a reviewed durable Privy quorum registry is available.
 * A TEST ownership proof is not a verified Privy wallet/quorum binding.
 * No runtime route, signing, funding or provider mutation is authorized.
 */
export class UnconfiguredPrivyBindingReader implements PrivyCustomerBindingReader {
  async findVerifiedDevelopmentBindings(_scope: {
    principalId: string; supabaseSubject: string; appId: string;
  }): Promise<readonly PrivyQuorumExpectedBinding[]> {
    throw new ApiError(503, 'provider_wallet_unavailable', 'Verified Privy binding registry is not configured');
  }
}
