import type { AuthenticatedPrincipal } from './authentication.js';
import { ApiError } from './errors.js';

/**
 * Pure, unmounted validator for read-only Privy responses. Callers must resolve
 * the principal and expected binding from trusted server storage and fetch the
 * wallet/quorum with the same authenticated Dev app credential. This does not
 * establish freshness, durable binding, app mode, policy contents, or authority.
 */
export interface PrivyQuorumExpectedBinding {
  readonly environment: 'development';
  readonly state: 'verified';
  readonly principalId: string;
  readonly supabaseSubject: string;
  readonly appId: string;
  readonly privyUserId: string;
  readonly walletId: string;
  readonly ownerQuorumId: string;
  readonly address: string;
  readonly expectedPolicyIds: readonly string[];
}

export interface PrivyQuorumEvidenceScope {
  readonly environment: 'development';
  readonly appId: string;
}

export interface PrivyCustomerQuorumEvidence {
  readonly provider: 'privy';
  readonly environment: 'development';
  readonly principalId: string;
  readonly appId: string;
  readonly walletId: string;
  readonly ownerQuorumId: string;
  readonly privyUserId: string;
  readonly customerOnlyQuorumObserved: true;
  readonly policyIdentifiersMatched: true;
  readonly policyContentVerified: false;
  readonly durableBindingVerified: false;
  readonly signingAuthorized: false;
  readonly fundingAuthorized: false;
  readonly canonical: false;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PRIVY_DID = /^did:privy:[a-zA-Z0-9_-]{1,128}$/;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function validString(value: unknown, pattern: RegExp): value is string {
  return typeof value === 'string' && pattern.test(value);
}
function identifiers(value: unknown): value is string[] {
  return Array.isArray(value) && Array.from(value).every((item: unknown) => validString(item, ID))
    && new Set(value).size === value.length;
}
function empty(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}
function absentOrNull(value: unknown): boolean {
  return value === undefined || value === null;
}
function conflict(): ApiError {
  return new ApiError(409, 'provider_wallet_conflict', 'Customer wallet ownership evidence does not match the approved binding');
}

/**
 * Accept only a single user-only 1-of-1 quorum with no external keys, nested
 * quorums, delegated signers, or automations. Explicit empty automation and
 * nested-quorum lists are required even when the provider documents omission
 * as possible. An omitted list is not evidence that no authority exists.
 * An ID match does not verify policy contents nor prove on-chain settlement.
 */
export function verifyPrivyCustomerQuorumEvidence(
  scope: PrivyQuorumEvidenceScope,
  principal: AuthenticatedPrincipal,
  binding: PrivyQuorumExpectedBinding,
  walletResponse: unknown,
  quorumResponse: unknown,
): PrivyCustomerQuorumEvidence {
  if (scope.environment !== 'development' || binding.environment !== 'development')
    throw new ApiError(403, 'provider_environment_mismatch', 'Privy quorum evidence is restricted to development');
  if (
    principal.provider !== 'SUPABASE_AUTH' ||
    !validString(principal.id, UUID) || !validString(principal.providerSubject, UUID) ||
    binding.state !== 'verified' || binding.principalId !== principal.id ||
    binding.supabaseSubject !== principal.providerSubject ||
    !validString(scope.appId, ID) || binding.appId !== scope.appId ||
    !validString(binding.privyUserId, PRIVY_DID) ||
    !validString(binding.walletId, ID) || !validString(binding.ownerQuorumId, ID) ||
    !validString(binding.address, EVM_ADDRESS) || /^0x0{40}$/i.test(binding.address) ||
    !identifiers(binding.expectedPolicyIds)
  ) throw conflict();

  const wallet = record(walletResponse);
  const quorum = record(quorumResponse);
  if (!wallet || !quorum)
    throw new ApiError(502, 'provider_response_invalid', 'Privy quorum evidence is invalid');

  if (
    wallet.id !== binding.walletId || wallet.owner_id !== binding.ownerQuorumId ||
    wallet.chain_type !== 'ethereum' || !validString(wallet.address, EVM_ADDRESS) ||
    wallet.address.toLowerCase() !== binding.address.toLowerCase() ||
    wallet.archived_at !== null || wallet.exported_at !== null || wallet.imported_at !== null ||
    wallet.parent_wallet_id !== null ||
    !empty(wallet.additional_signers) || !Object.hasOwn(wallet, 'automations') || !empty(wallet.automations) ||
    !absentOrNull(wallet.custody) || !absentOrNull(wallet.chain) ||
    (wallet.authorization_threshold !== undefined && wallet.authorization_threshold !== 1) ||
    !identifiers(wallet.policy_ids) ||
    wallet.policy_ids.length !== binding.expectedPolicyIds.length ||
    !wallet.policy_ids.every(id => binding.expectedPolicyIds.includes(id))
  ) throw conflict();

  // Attribution is ancillary, not ownership. An incompatible or unknown
  // explicitly supplied entity is rejected; no ID format conversion is assumed.
  if (!absentOrNull(wallet.entity)) {
    const entity = record(wallet.entity);
    if (!entity || entity.type !== 'user' || entity.id !== binding.privyUserId) throw conflict();
  }

  if (
    quorum.id !== binding.ownerQuorumId ||
    quorum.authorization_threshold !== 1 ||
    !Array.isArray(quorum.user_ids) || quorum.user_ids.length !== 1 ||
    quorum.user_ids[0] !== binding.privyUserId ||
    !empty(quorum.authorization_keys) || !Object.hasOwn(quorum, 'key_quorum_ids') || !empty(quorum.key_quorum_ids)
  ) throw conflict();

  return {
    provider: 'privy',
    environment: 'development',
    principalId: principal.id,
    appId: scope.appId,
    walletId: binding.walletId,
    ownerQuorumId: binding.ownerQuorumId,
    privyUserId: binding.privyUserId,
    customerOnlyQuorumObserved: true,
    policyIdentifiersMatched: true,
    policyContentVerified: false,
    durableBindingVerified: false,
    signingAuthorized: false,
    fundingAuthorized: false,
    canonical: false,
  };
}
