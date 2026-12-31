import type { AuthenticatedPrincipal } from './authentication.js';
import {
  assertPrivyQuorumMatch,
  assertPrivyPolicyMatch,
  verifyPrivyCustomerQuorumEvidence,
  verifyPrivyPolicyEvidence,
  type PrivyQuorumExpectedBinding,
} from './privy-customer-quorum-evidence.js';
import { ApiError } from './errors.js';

/**
 * Transition-only Privy observation. There is deliberately no runtime route,
 * provisioning, signing, settlement, or ledger authority in this module.
 * Callers must obtain the principal and binding from server-owned storage.
 * Neither a provider user ID nor a wallet address proves ownership by itself.
 */
export interface PrivyObservationConfig {
  environment: 'development';
  appId: string;
  readOnlyAppSecret: string;
}

export interface PrivyWalletBinding {
  environment: 'development';
  state: 'verified';
  principalId: string;
  supabaseSubject: string;
  appId: string;
  privyUserId: string;
  walletId: string;
  ownerQuorumId: string;
  address: string;
}

export interface PrivyWalletObservation {
  readonly provider: 'privy';
  readonly environment: 'development';
  readonly principalId: string;
  readonly appId: string;
  readonly privyUserId: string;
  readonly walletId: string;
  readonly ownerQuorumId: string;
  readonly address: string;
  readonly chainType: 'ethereum';
  readonly canonical: false;
  readonly fundingAuthorized: false;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROVIDER_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const PRIVY_DID = /^did:privy:[a-zA-Z0-9_-]{1,128}$/;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const ORIGIN = 'https://api.privy.io';

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function conflict(): ApiError {
  return new ApiError(
    409,
    'provider_wallet_conflict',
    'Wallet evidence does not match the approved binding',
  );
}

/**
 * Observes an existing, separately verified binding; never discovers a
 * destination from request-supplied identifiers and never activates a route.
 * An EVM wallet address is not proof of a particular network or asset.
 */
export async function observePrivyDevelopmentWallet(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyWalletBinding,
  request: typeof fetch = fetch,
): Promise<PrivyWalletObservation> {
  const { observation } = await readWallet(
    { ...config },
    { ...principal },
    { ...binding },
    request,
  );
  return observation;
}

async function readWallet(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyWalletBinding,
  request: typeof fetch,
) {
  if (config.environment !== 'development' || binding.environment !== 'development')
    throw new ApiError(
      403,
      'provider_environment_mismatch',
      'Privy observation is restricted to development',
    );

  if (
    typeof config.appId !== 'string' ||
    !PROVIDER_ID.test(config.appId) ||
    typeof config.readOnlyAppSecret !== 'string' ||
    !config.readOnlyAppSecret ||
    config.readOnlyAppSecret !== config.readOnlyAppSecret.trim()
  )
    throw new ApiError(
      503,
      'provider_not_configured',
      'Privy read-only credentials are not configured',
    );

  if (
    typeof principal.id !== 'string' ||
    typeof principal.providerSubject !== 'string' ||
    typeof binding.walletId !== 'string' ||
    typeof binding.ownerQuorumId !== 'string' ||
    typeof binding.privyUserId !== 'string' ||
    typeof binding.address !== 'string' ||
    principal.provider !== 'SUPABASE_AUTH' ||
    !UUID.test(principal.id) ||
    !UUID.test(principal.providerSubject) ||
    binding.state !== 'verified' ||
    binding.principalId !== principal.id ||
    binding.supabaseSubject !== principal.providerSubject ||
    binding.appId !== config.appId ||
    !PRIVY_DID.test(binding.privyUserId) ||
    !PROVIDER_ID.test(binding.walletId) ||
    !PROVIDER_ID.test(binding.ownerQuorumId) ||
    !EVM_ADDRESS.test(binding.address) ||
    /^0x0{40}$/i.test(binding.address)
  )
    throw conflict();

  const { wallet, lookup } = await readProviderWallet(config, principal, binding, request);

  // Confirming a previously approved owner quorum reference is not proof that
  // the quorum is still user-only. A separate ownership/policy recheck and
  // bank/chain/Stripe evidence gate must precede any financial use.
  const observation: PrivyWalletObservation = {
    provider: 'privy',
    environment: 'development',
    principalId: principal.id,
    appId: config.appId,
    privyUserId: binding.privyUserId,
    walletId: binding.walletId,
    ownerQuorumId: binding.ownerQuorumId,
    address: wallet.address,
    chainType: 'ethereum',
    canonical: false,
    fundingAuthorized: false,
  };
  return { observation, wallet, lookup };
}

/** Read the full evidence set under one server credential and an immutable
 * snapshot of the server-resolved binding. No provider-supplied ID selects a URL.
 */
export async function observePrivyDevelopmentPolicyEvidence(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyQuorumExpectedBinding,
  approvedSnapshots: readonly unknown[],
  request: typeof fetch = fetch,
) {
  const ids = binding.expectedPolicyIds;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    new Set(ids).size !== ids.length ||
    !Array.from(ids).every((id) => typeof id === 'string' && PROVIDER_ID.test(id)) ||
    !Array.isArray(approvedSnapshots) ||
    approvedSnapshots.length !== ids.length
  )
    throw conflict();

  const scope = { ...config };
  const customer = { ...principal };
  const expected = { ...binding, expectedPolicyIds: [...ids] };
  const approved = structuredClone(approvedSnapshots);
  const { wallet, lookup } = await readWallet(scope, customer, expected, request);
  const quorum = await lookup('/v1/key_quorums/' + expected.ownerQuorumId, { method: 'GET' });
  verifyPrivyCustomerQuorumEvidence(scope, customer, expected, wallet, quorum);
  const policies = [];
  for (const id of expected.expectedPolicyIds) {
    const policy = await lookup('/v1/policies/' + id, { method: 'GET' });
    if (policy.id !== id) throw conflict();
    policies.push(policy);
  }
  return verifyPrivyPolicyEvidence(scope, customer, expected, wallet, quorum, approved, policies);
}

async function readProviderWallet(
  config: Omit<PrivyObservationConfig, 'environment'>,
  principal: AuthenticatedPrincipal,
  binding: Omit<PrivyWalletBinding, 'environment'>,
  request: typeof fetch,
) {
  async function lookup(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await request(ORIGIN + path, {
        ...init,
        headers: {
          authorization:
            'Basic ' +
            Buffer.from(config.appId + ':' + config.readOnlyAppSecret).toString('base64'),
          'privy-app-id': config.appId,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw new ApiError(503, 'provider_unavailable', 'Privy wallet observation is unavailable');
    }
    if (response.status === 404)
      throw new ApiError(
        409,
        'provider_wallet_not_linked',
        'Privy evidence for this binding was not found',
      );
    if (response.status !== 200)
      throw new ApiError(503, 'provider_unavailable', 'Privy wallet observation is unavailable');

    const result = object(await response.json().catch(() => null));
    if (!result)
      throw new ApiError(502, 'provider_response_invalid', 'Privy wallet evidence is invalid');
    return result;
  }

  // This POST is explicitly a read-only lookup, not account creation.
  const user = await lookup('/v1/users/custom_auth/id', {
    method: 'POST',
    body: JSON.stringify({ custom_user_id: principal.providerSubject }),
  });
  if (user.id !== binding.privyUserId || user.is_guest !== false) throw conflict();

  const wallet = await lookup('/v1/wallets/' + encodeURIComponent(binding.walletId), {
    method: 'GET',
  });
  if (
    wallet.id !== binding.walletId ||
    wallet.chain_type !== 'ethereum' ||
    typeof wallet.address !== 'string' ||
    !EVM_ADDRESS.test(wallet.address) ||
    wallet.address.toLowerCase() !== binding.address.toLowerCase() ||
    wallet.owner_id !== binding.ownerQuorumId ||
    wallet.archived_at !== null ||
    wallet.exported_at !== null ||
    wallet.imported_at !== null ||
    wallet.parent_wallet_id !== null ||
    !Array.isArray(wallet.additional_signers) ||
    wallet.additional_signers.length !== 0
  )
    throw conflict();

  return { wallet: { ...wallet, address: wallet.address }, lookup };
}

/** Internal transport for the authenticated production composition. No browser route. */
export async function compareProductionPrivyResponses(
  config: { appId: string; readOnlyAppSecret: string; approvedSnapshots: readonly unknown[] },
  principal: AuthenticatedPrincipal,
  binding: Omit<PrivyQuorumExpectedBinding, 'environment'> & { environment: 'production' },
  request: typeof fetch,
) {
  if (
    binding.environment !== 'production' ||
    principal.assuranceLevel !== 'aal2' ||
    principal.provider !== 'SUPABASE_AUTH' ||
    binding.state !== 'verified' ||
    binding.principalId !== principal.id ||
    binding.supabaseSubject !== principal.providerSubject ||
    binding.appId !== config.appId ||
    !PROVIDER_ID.test(binding.walletId) ||
    !PROVIDER_ID.test(binding.ownerQuorumId) ||
    !binding.expectedPolicyIds.every((id) => typeof id === 'string' && PROVIDER_ID.test(id))
  )
    throw conflict();
  const { wallet, lookup } = await readProviderWallet(config, principal, binding, request);
  const quorum = await lookup('/v1/key_quorums/' + binding.ownerQuorumId, { method: 'GET' });
  assertPrivyQuorumMatch(config, principal, binding, wallet, quorum);
  const policies = [];
  for (const id of binding.expectedPolicyIds) {
    const policy = await lookup('/v1/policies/' + id, { method: 'GET' });
    if (policy.id !== id) throw conflict();
    policies.push(policy);
  }
  assertPrivyPolicyMatch(binding.expectedPolicyIds, config.approvedSnapshots, policies);
}
