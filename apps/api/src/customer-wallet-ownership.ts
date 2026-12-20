import { createHash, randomBytes } from 'node:crypto';
import { recoverMessageAddress } from 'viem';
import { ApiError } from './errors.js';
import type { IdentityPrincipalResolver } from './identity-principal.js';

const TEST_CHAIN_ID = 84532;
const TTL_MS = 5 * 60 * 1000;
const OPAQUE_ID = /^[a-zA-Z0-9:_-]{1,255}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const opaqueId = (value: unknown): value is string => typeof value === 'string' && OPAQUE_ID.test(value);
const evmAddress = (value: unknown): value is string => typeof value === 'string' && ADDRESS.test(value);
const digest = (value: unknown): value is string => typeof value === 'string' && DIGEST.test(value);
const isoTime = (value: unknown): value is string => typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;

/**
 * A server-side adapter must independently resolve the authenticated Supabase
 * subject, never accept wallet metadata from the browser. No signing authority.
 */
export interface EmbeddedWalletProvider {
  readonly id: string;
  findCustomerWallet(subject: string): Promise<EmbeddedWalletAttestation | null>;
}

export interface EmbeddedWalletAttestation {
  provider: string;
  providerWalletId: string;
  supabaseSubject: string;
  environment: 'TEST' | 'LIVE';
  chainId: number;
  address: string;
  accountType: 'EOA' | 'SMART_ACCOUNT';
  customerCanSign: boolean;
  delegated: boolean;
  imported: boolean;
}

interface WalletIdentity {
  principalId: string;
  provider: string;
  providerWalletId: string;
  address: string;
  chainId: typeof TEST_CHAIN_ID;
  environment: 'TEST';
}

export interface WalletChallenge extends WalletIdentity {
  id: string;
  subjectDigest: string;
  nonce: string;
  issuedAt: string;
  expiresAt: string;
}

/**
 * The eventual durable adapter MUST atomically compare the complete stored
 * challenge, recheck active subject/principal, check expiry using database time,
 * consume once, and insert the unique binding (or reject a conflict).
 * No implementation is supplied here; do not wire an in-memory store to HTTP.
 */
export interface CustomerWalletOwnershipStore {
  issue(challenge: WalletChallenge): Promise<void>;
  find(id: string): Promise<WalletChallenge | null>;
  consumeAndBind(input: {
    challenge: WalletChallenge;
    authenticatedSubject: string;
    proofDigest: string;
  }): Promise<'BOUND' | 'CONFLICT' | 'EXPIRED' | 'CONSUMED' | 'INACTIVE'>;
}

const hash = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const fail = () => new ApiError(403, 'forbidden', 'Customer wallet ownership is not verified');
const unavailable = () => new ApiError(503, 'provider_wallet_unavailable', 'Customer wallet setup is unavailable');

function validateChallenge(challenge: WalletChallenge) {
  if (!opaqueId(challenge.id) || !opaqueId(challenge.principalId) ||
      !opaqueId(challenge.provider) || !opaqueId(challenge.providerWalletId) ||
      !digest(challenge.nonce) || !digest(challenge.subjectDigest) ||
      !evmAddress(challenge.address) || challenge.address !== challenge.address.toLowerCase() ||
      challenge.address === '0x0000000000000000000000000000000000000000' ||
      challenge.environment !== 'TEST' || challenge.chainId !== TEST_CHAIN_ID ||
      !isoTime(challenge.issuedAt) || !isoTime(challenge.expiresAt) ||
      Date.parse(challenge.expiresAt) - Date.parse(challenge.issuedAt) !== TTL_MS) throw fail();
}

export function customerWalletChallengeMessage(challenge: WalletChallenge): string {
  validateChallenge(challenge);
  return [
    'Neptlium customer wallet ownership verification',
    'Purpose: verify ownership only; not a payment or transfer.',
    'Environment: TEST',
    'Chain ID: 84532',
    `Principal: ${challenge.principalId}`,
    `Subject digest: ${challenge.subjectDigest}`,
    `Provider: ${challenge.provider}`,
    `Provider wallet: ${challenge.providerWalletId}`,
    `Address: ${challenge.address}`,
    `Challenge: ${challenge.id}`,
    `Nonce: ${challenge.nonce}`,
    `Issued: ${challenge.issuedAt}`,
    `Expires: ${challenge.expiresAt}`,
  ].join('\n');
}

/** Domain foundation only: deliberately not mounted on any network route. */
export class CustomerWalletOwnership {
  constructor(
    private readonly resolver: IdentityPrincipalResolver,
    private readonly provider: EmbeddedWalletProvider | null,
    private readonly store: CustomerWalletOwnershipStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async identity(subject: string): Promise<WalletIdentity> {
    if (!this.provider || !opaqueId(this.provider.id)) throw unavailable();
    if (!opaqueId(subject)) throw fail();
    const resolved = await this.resolver.resolveActivePrincipal('SUPABASE_AUTH', subject);
    if (!resolved || resolved.principal.status !== 'ACTIVE' ||
        resolved.provider !== 'SUPABASE_AUTH' || resolved.providerSubject !== subject ||
        !opaqueId(resolved.principal.id)) throw fail();
    const attestation = await this.provider.findCustomerWallet(subject);
    if (!attestation || attestation.provider !== this.provider.id ||
        attestation.supabaseSubject !== subject || attestation.environment !== 'TEST' ||
        attestation.chainId !== TEST_CHAIN_ID || attestation.accountType !== 'EOA' ||
        attestation.customerCanSign !== true || attestation.delegated !== false ||
        attestation.imported !== false || !opaqueId(attestation.providerWalletId) ||
        !evmAddress(attestation.address) ||
        attestation.address.toLowerCase() === '0x0000000000000000000000000000000000000000') throw fail();
    return {
      principalId: resolved.principal.id, provider: attestation.provider,
      providerWalletId: attestation.providerWalletId,
      address: attestation.address.toLowerCase(), chainId: TEST_CHAIN_ID, environment: 'TEST',
    };
  }

  /** subject must come exclusively from an authenticated server request. */
  async issue(subject: string) {
    const identity = await this.identity(subject);
    const now = this.now();
    const challenge: WalletChallenge = {
      ...identity, id: randomBytes(24).toString('hex'), subjectDigest: hash(subject),
      nonce: randomBytes(32).toString('hex'), issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + TTL_MS).toISOString(),
    };
    const message = customerWalletChallengeMessage(challenge);
    await this.store.issue(challenge);
    return { id: challenge.id, message, expiresAt: challenge.expiresAt, address: challenge.address };
  }

  /** Only the challenge ID and signature are customer inputs. */
  async confirm(subject: string, challengeId: string, signature: string) {
    if (!/^[a-f0-9]{48}$/.test(challengeId) || !/^0x[0-9a-fA-F]{130}$/.test(signature)) throw fail();
    const identity = await this.identity(subject);
    const stored = await this.store.find(challengeId);
    if (!stored) throw fail();
    const challenge = { ...stored };
    const message = customerWalletChallengeMessage(challenge);
    if (challenge.id !== challengeId || challenge.subjectDigest !== hash(subject) ||
        challenge.principalId !== identity.principalId || challenge.provider !== identity.provider ||
        challenge.providerWalletId !== identity.providerWalletId || challenge.address !== identity.address ||
        challenge.chainId !== identity.chainId || challenge.environment !== identity.environment) throw fail();
    const now = this.now().getTime();
    if (now < Date.parse(challenge.issuedAt) || now >= Date.parse(challenge.expiresAt))
      throw new ApiError(410, 'destination_not_verified', 'Customer wallet challenge expired');
    let recovered: string;
    try {
      recovered = await recoverMessageAddress({ message, signature: signature as `0x${string}` });
    } catch {
      throw fail();
    }
    if (recovered.toLowerCase() !== identity.address) throw fail();
    const result = await this.store.consumeAndBind({
      challenge, authenticatedSubject: subject, proofDigest: hash(message + '\n' + signature.toLowerCase()),
    });
    if (result !== 'BOUND') throw new ApiError(409, 'provider_wallet_conflict', 'Customer wallet binding was not committed');
    return { address: identity.address, chainId: identity.chainId, environment: identity.environment, ownershipVerified: true as const };
  }
}
