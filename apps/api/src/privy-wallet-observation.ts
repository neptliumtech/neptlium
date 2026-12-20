import type { AuthenticatedPrincipal } from './authentication.js';
import { ApiError } from './errors.js';
import {
  verifyPrivyCustomerQuorumEvidence,
  type PrivyCustomerQuorumEvidence,
  type PrivyQuorumExpectedBinding,
} from './privy-customer-quorum-evidence.js';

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
// A bounded Dev evidence response, not an unrestricted provider data import.
const MAX_PRIVY_EVIDENCE_BYTES = 256 * 1024;

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function conflict(): ApiError {
  return new ApiError(409, 'provider_wallet_conflict', 'Wallet evidence does not match the approved binding');
}

// Bound actual decoded response-body bytes for every lookup, regardless of
// Content-Length or transfer encoding. Do not buffer or parse a larger payload.
async function readBoundedEvidence(response: Response): Promise<Record<string, unknown>> {
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  try {
    reader = response.body?.getReader();
    if (!reader) throw new Error();
    const length = response.headers.get('content-length');
    if (length !== null && /^\d+$/.test(length) && Number(length) > MAX_PRIVY_EVIDENCE_BYTES)
      throw new Error();
    const bytes = new Uint8Array(MAX_PRIVY_EVIDENCE_BYTES);
    let used = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array) || value.byteLength > MAX_PRIVY_EVIDENCE_BYTES - used) throw new Error();
      bytes.set(value, used);
      used += value.byteLength;
    }
    const result = object(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used))));
    if (!result) throw new Error();
    return result;
  } catch {
    // Do not wait indefinitely on a provider's cancellation callback or expose
    // its raw error/payload. The request timeout also bounds real fetch reads.
    if (reader) void reader.cancel().catch(() => {});
    throw new ApiError(502, 'provider_response_invalid', 'Privy wallet evidence is invalid');
  } finally {
    reader?.releaseLock();
  }
}

// Require a direct, server-observed association, not a connected external
// address, a smart wallet, a cross-app account, or an identity-token default.
// The current Privy REST model permits a nullable wallet ID; this candidate
// deliberately requires the exact non-null ID of the independently bound
// wallet, as well as explicit unilateral signing evidence. This is evidence
// only; a linked account does not establish current policy or funding authority.
function requireLinkedCustomerWallet(
  user: Record<string, unknown>,
  principal: AuthenticatedPrincipal,
  binding: PrivyWalletBinding,
) {
  if (
    user.id !== binding.privyUserId ||
    user.is_guest !== false ||
    (user.frozen_at !== undefined && user.frozen_at !== null) ||
    !Array.isArray(user.linked_accounts) ||
    user.linked_accounts.length > 256
  ) throw conflict();
  const links = Array.from(user.linked_accounts, object);
  if (links.some(link => !link || typeof link.type !== 'string')) throw conflict();
  const custom = links.filter(link => link?.type === 'custom_auth');
  if (custom.length !== 1 || custom[0]?.custom_user_id !== principal.providerSubject)
    throw conflict();
  const matches = links.filter(link =>
    (link?.type === 'wallet' || link?.type === 'smart_wallet') &&
    (link.id === binding.walletId ||
      (typeof link.address === 'string' && link.address.toLowerCase() === binding.address.toLowerCase())),
  );
  if (matches.length !== 1) throw conflict();
  const linked = matches[0];
  if (
    !linked || linked.type !== 'wallet' || linked.id !== binding.walletId ||
    linked.chain_type !== 'ethereum' ||
    typeof linked.address !== 'string' ||
    linked.address.toLowerCase() !== binding.address.toLowerCase() ||
    linked.wallet_client !== 'privy' || linked.wallet_client_type !== 'privy' ||
    linked.connector_type !== 'embedded' || linked.imported !== false ||
    linked.delegated !== false || linked.user_can_sign !== true
  ) throw conflict();
}

/**
 * Observes an existing, separately verified binding; never discovers a
 * destination from request-supplied identifiers and never activates a route.
 * An EVM wallet address is not proof of a particular network or asset.
 */
async function readPrivyDevelopmentWalletEvidence(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyWalletBinding,
  request: typeof fetch = fetch,
) {
  if (config.environment !== 'development' || binding.environment !== 'development')
    throw new ApiError(403, 'provider_environment_mismatch', 'Privy observation is restricted to development');

  if (!PROVIDER_ID.test(config.appId) || !config.readOnlyAppSecret || config.readOnlyAppSecret !== config.readOnlyAppSecret.trim())
    throw new ApiError(503, 'provider_not_configured', 'Privy read-only credentials are not configured');

  if (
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
  ) throw conflict();

  const authorization = 'Basic ' + Buffer.from(config.appId + ':' + config.readOnlyAppSecret).toString('base64');
  async function lookup(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await request(ORIGIN + path, {
        ...init,
        headers: {
          authorization,
          'privy-app-id': config.appId,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw new ApiError(503, 'provider_unavailable', 'Privy wallet observation is unavailable');
    }
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => {});
      if (response.status === 404)
        throw new ApiError(409, 'provider_wallet_not_linked', 'Privy evidence for this binding was not found');
      throw new ApiError(503, 'provider_unavailable', 'Privy wallet observation is unavailable');
    }
    return readBoundedEvidence(response);
  }

  // This POST is explicitly a read-only lookup, not account creation.
  const user = await lookup('/v1/users/custom_auth/id', {
    method: 'POST',
    body: JSON.stringify({ custom_user_id: principal.providerSubject }),
  });
  requireLinkedCustomerWallet(user, principal, binding);

  const wallet = await lookup('/v1/wallets/' + encodeURIComponent(binding.walletId), { method: 'GET' });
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
  ) throw conflict();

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

export async function observePrivyDevelopmentWallet(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyWalletBinding,
  request: typeof fetch = fetch,
): Promise<PrivyWalletObservation> {
  // Snapshot caller-owned references synchronously, before the first await.
  const credential = { ...config };
  const authenticated = { ...principal };
  const expected = { ...binding };
  return (await readPrivyDevelopmentWalletEvidence(credential, authenticated, expected, request)).observation;
}

/**
 * Source-only composition candidate. Reuse a single read-only app credential
 * and wallet response for both existing validators. Omitted automation or
 * nested-quorum data is not authoritative proof of absence. Real Dev provider
 * fixtures must establish this representation before any runtime assembly.
 */
export async function observePrivyDevelopmentWalletQuorum(
  config: PrivyObservationConfig,
  principal: AuthenticatedPrincipal,
  binding: PrivyQuorumExpectedBinding,
  request: typeof fetch,
): Promise<PrivyCustomerQuorumEvidence> {
  // The policy-ID array must also be copied, not just its containing binding.
  const credential = { ...config };
  const authenticated = { ...principal };
  const bound = { ...binding };
  if (!Array.isArray(bound.expectedPolicyIds)) throw conflict();
  const expected = { ...bound, expectedPolicyIds: Array.from(bound.expectedPolicyIds) };
  const evidence = await readPrivyDevelopmentWalletEvidence(credential, authenticated, expected, request);
  const quorum = await evidence.lookup('/v1/key_quorums/' + encodeURIComponent(expected.ownerQuorumId), { method: 'GET' });
  return verifyPrivyCustomerQuorumEvidence(
    { environment: credential.environment, appId: credential.appId },
    authenticated, expected, evidence.wallet, quorum,
  );
}
