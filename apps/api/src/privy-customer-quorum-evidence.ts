import { isDeepStrictEqual } from 'node:util';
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
  return (
    Array.isArray(value) &&
    Array.from(value).every((item: unknown) => validString(item, ID)) &&
    new Set(value).size === value.length
  );
}
function empty(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}
function absentOrEmpty(value: unknown): boolean {
  return value === undefined || empty(value);
}
function absentOrNull(value: unknown): boolean {
  return value === undefined || value === null;
}
function conflict(): ApiError {
  return new ApiError(
    409,
    'provider_wallet_conflict',
    'Customer wallet ownership evidence does not match the approved binding',
  );
}

/**
 * Accept only a single user-only 1-of-1 quorum with no external keys, nested
 * quorums, delegated signers, or automations. Optional response fields may be
 * omitted by the documented API; if present, they must be unambiguous.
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
    throw new ApiError(
      403,
      'provider_environment_mismatch',
      'Privy quorum evidence is restricted to development',
    );
  assertPrivyQuorumMatch(scope, principal, binding, walletResponse, quorumResponse);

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

/**
 * Compare complete GET /v1/policies/{policy_id} responses with independently
 * reviewed snapshots from trusted server storage for this binding. Never take
 * the snapshots from a client or derive them from the responses under review.
 * Exact equality includes the owner, rule order, conditions and any new fields.
 * This checks drift only. It cannot approve a policy or authorize a signature.
 */
export function verifyPrivyPolicyEvidence(
  scope: PrivyQuorumEvidenceScope,
  principal: AuthenticatedPrincipal,
  binding: PrivyQuorumExpectedBinding,
  walletResponse: unknown,
  quorumResponse: unknown,
  approvedSnapshots: readonly unknown[],
  policyResponses: readonly unknown[],
) {
  const evidence = verifyPrivyCustomerQuorumEvidence(
    scope,
    principal,
    binding,
    walletResponse,
    quorumResponse,
  );
  assertPrivyPolicyMatch(binding.expectedPolicyIds, approvedSnapshots, policyResponses);
  return { ...evidence, policyContentVerified: true } as const;
}

/** Shared response comparisons only. The caller must establish the environment first. */
export function assertPrivyQuorumMatch(
  scope: { appId: string },
  principal: AuthenticatedPrincipal,
  binding: Omit<PrivyQuorumExpectedBinding, 'environment'>,
  walletResponse: unknown,
  quorumResponse: unknown,
) {
  if (
    principal.provider !== 'SUPABASE_AUTH' ||
    !validString(principal.id, UUID) ||
    !validString(principal.providerSubject, UUID) ||
    binding.state !== 'verified' ||
    binding.principalId !== principal.id ||
    binding.supabaseSubject !== principal.providerSubject ||
    !validString(scope.appId, ID) ||
    binding.appId !== scope.appId ||
    !validString(binding.privyUserId, PRIVY_DID) ||
    !validString(binding.walletId, ID) ||
    !validString(binding.ownerQuorumId, ID) ||
    !validString(binding.address, EVM_ADDRESS) ||
    /^0x0{40}$/i.test(binding.address) ||
    !identifiers(binding.expectedPolicyIds)
  )
    throw conflict();

  const wallet = record(walletResponse);
  const quorum = record(quorumResponse);
  if (!wallet || !quorum)
    throw new ApiError(502, 'provider_response_invalid', 'Privy quorum evidence is invalid');

  if (
    wallet.id !== binding.walletId ||
    wallet.owner_id !== binding.ownerQuorumId ||
    wallet.chain_type !== 'ethereum' ||
    !validString(wallet.address, EVM_ADDRESS) ||
    wallet.address.toLowerCase() !== binding.address.toLowerCase() ||
    wallet.archived_at !== null ||
    wallet.exported_at !== null ||
    wallet.imported_at !== null ||
    wallet.parent_wallet_id !== null ||
    !empty(wallet.additional_signers) ||
    !absentOrEmpty(wallet.automations) ||
    !absentOrNull(wallet.custody) ||
    !absentOrNull(wallet.chain) ||
    (wallet.authorization_threshold !== undefined && wallet.authorization_threshold !== 1) ||
    !identifiers(wallet.policy_ids) ||
    wallet.policy_ids.length !== binding.expectedPolicyIds.length ||
    !wallet.policy_ids.every((id) => binding.expectedPolicyIds.includes(id))
  )
    throw conflict();

  // Attribution is ancillary, not ownership. An incompatible or unknown
  // explicitly supplied entity is rejected; no ID format conversion is assumed.
  if (!absentOrNull(wallet.entity)) {
    const entity = record(wallet.entity);
    if (!entity || entity.type !== 'user' || entity.id !== binding.privyUserId) throw conflict();
  }

  if (
    quorum.id !== binding.ownerQuorumId ||
    quorum.authorization_threshold !== 1 ||
    !Array.isArray(quorum.user_ids) ||
    quorum.user_ids.length !== 1 ||
    quorum.user_ids[0] !== binding.privyUserId ||
    !empty(quorum.authorization_keys) ||
    !absentOrEmpty(quorum.key_quorum_ids)
  )
    throw conflict();
}

export function assertPrivyPolicyMatch(
  ids: readonly string[],
  approvedSnapshots: readonly unknown[],
  policyResponses: readonly unknown[],
) {
  if (!ids.length) throw conflict();

  function indexPolicies(values: readonly unknown[]) {
    if (!Array.isArray(values) || values.length !== ids.length) throw conflict();
    const policies = new Map<string, Record<string, unknown>>();
    for (const value of values) {
      const policy = record(value);
      if (
        !policy ||
        !validString(policy.id, ID) ||
        !ids.includes(policy.id) ||
        policies.has(policy.id) ||
        policy.chain_type !== 'ethereum' ||
        policy.version !== '1.0' ||
        !(policy.owner_id === null || validString(policy.owner_id, ID)) ||
        !Array.isArray(policy.rules) ||
        !policy.rules.length
      )
        throw conflict();
      const rules = new Set<string>();
      for (const rawRule of policy.rules) {
        const rule = record(rawRule);
        if (
          !rule ||
          !validString(rule.id, ID) ||
          rules.has(rule.id) ||
          !validString(rule.method, ID) ||
          (rule.action !== 'ALLOW' && rule.action !== 'DENY') ||
          !Array.isArray(rule.conditions) ||
          (rule.action === 'ALLOW' && rule.conditions.length === 0) ||
          !Array.from(rule.conditions).every((condition) => record(condition))
        )
          throw conflict();
        rules.add(rule.id);
      }
      policies.set(policy.id, policy);
    }
    return policies;
  }

  const approved = indexPolicies(approvedSnapshots);
  const observed = indexPolicies(policyResponses);
  if (!isDeepStrictEqual(approved, observed)) throw conflict();
}
