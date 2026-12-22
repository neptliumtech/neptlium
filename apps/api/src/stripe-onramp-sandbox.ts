import { prepareStripeOnrampPrefill } from './stripe-onramp-prefill.js';
import type { FinancialRepository } from './financial-repository.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

export const SANDBOX_NOTICE_VERSION = 'stripe-onramp-test-v1';
export interface SandboxOnrampConsentReceipt {
  ownerId: string;
  fundingIntentId: string;
  environment: 'TEST';
  noticeVersion: string;
  acceptedAt: string;
  revokedAt: string | null;
  eligibility: 'verified' | 'unknown' | 'restricted';
}

/** Implemented by a trusted, durable server-side consent/eligibility repository, not a browser payload. */
export interface SandboxOnrampConsentStore {
  find(owner: string, intent: string): Promise<SandboxOnrampConsentReceipt | null>;
}
export interface SandboxOnrampBinding {
  owner_id: string;
  funding_intent_id: string;
  wallet_address: string;
  environment: 'test';
  stripe_session_id: string | null;
}
export interface SandboxOnrampStore {
  reserve(
    owner: string,
    intent: string,
    address: string,
  ): Promise<{ stripe_session_id: string | null; created_at: string }>;
  bind(owner: string, intent: string, session: string): Promise<{ stripe_session_id: string }>;
  findBound(owner: string, intent: string): Promise<SandboxOnrampBinding | null>;
}

export class SupabaseSandboxOnrampStore implements SandboxOnrampStore {
  constructor(
    private readonly url: string,
    private readonly secret: string,
    private readonly request = fetch,
  ) {}
  private async rpc<T>(name: string, body: object): Promise<T> {
    const result = await this.request(new URL('/rest/v1/rpc/' + name, this.url), {
      method: 'POST',
      headers: { ...supabaseServerHeaders(this.secret), 'content-type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) throw new Error('Onramp storage unavailable');
    return (await result.json()) as T;
  }
  async findBound(owner: string, intent: string): Promise<SandboxOnrampBinding | null> {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuid.test(owner) || !uuid.test(intent)) throw new Error('Onramp binding invalid');
    const url = new URL('/rest/v1/stripe_onramp_sandbox_sessions', this.url);
    url.search = new URLSearchParams({
      select: 'owner_id,funding_intent_id,wallet_address,environment,stripe_session_id',
      owner_id: 'eq.' + owner,
      funding_intent_id: 'eq.' + intent,
      environment: 'eq.test',
      limit: '2',
    }).toString();
    const response = await this.request(url, {
      headers: supabaseServerHeaders(this.secret),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Onramp storage unavailable');
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length > 1) throw new Error('Onramp binding invalid');
    return rows[0] ?? null;
  }
  reserve(owner: string, intent: string, address: string) {
    return this.rpc<{ stripe_session_id: string | null; created_at: string }>(
      'reserve_stripe_onramp_sandbox',
      { p_owner: owner, p_intent: intent, p_address: address },
    );
  }
  bind(owner: string, intent: string, session: string) {
    return this.rpc<{ stripe_session_id: string }>('bind_stripe_onramp_sandbox', {
      p_owner: owner,
      p_intent: intent,
      p_session: session,
    });
  }
}

type OnrampInput = { ownerId: string; fundingIntentId: string };
type SandboxOnrampDependencies = {
  repository: Pick<FinancialRepository, 'getFundingIntent' | 'getDepositRoute'>;
  store: SandboxOnrampStore;
  consent: SandboxOnrampConsentStore;
  sandboxApproved: boolean;
  stripeTestKey: string;
  request?: typeof fetch;
};
async function assertSandboxConsent(deps: SandboxOnrampDependencies, input: OnrampInput) {
  if (!deps.sandboxApproved || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(deps.stripeTestKey))
    throw new Error('Onramp sandbox unavailable');
  const receipt = await deps.consent.find(input.ownerId, input.fundingIntentId);
  const accepted = Date.parse(receipt?.acceptedAt ?? '');
  if (
    !receipt ||
    receipt.ownerId !== input.ownerId ||
    receipt.fundingIntentId !== input.fundingIntentId ||
    receipt.environment !== 'TEST' ||
    receipt.noticeVersion !== SANDBOX_NOTICE_VERSION ||
    !Number.isFinite(accepted) ||
    accepted > Date.now() ||
    receipt.revokedAt !== null ||
    receipt.eligibility !== 'verified'
  )
    throw new Error('Onramp consent or eligibility unavailable');
}

async function assertCurrentSandboxRoute(
  deps: SandboxOnrampDependencies,
  input: OnrampInput,
  address: string,
) {
  const current = await prepareStripeOnrampPrefill(deps.repository, {
    ...input,
    environment: 'TEST',
  });
  if (current.get('wallet_addresses[base]')?.toLowerCase() !== address.toLowerCase())
    throw new Error('Onramp route changed');
}

/** A default selection is not a restriction: Stripe must preserve both singleton allowlists. */
function isExactSingleton(value: unknown, expected: string): boolean {
  return Array.isArray(value) && value.length === 1 && value[0] === expected;
}

/** Explicitly isolated test adapter, never wired into live HTTP or ledger posting. */
export async function createSandboxOnrampSession(
  dependencies: SandboxOnrampDependencies,
  requestedInput: OnrampInput,
) {
  // Pin the server-selected credential, transport, and principal for this invocation.
  // Consent itself is deliberately read fresh at every authorization boundary.
  const deps = { ...dependencies, request: dependencies.request ?? fetch };
  const input = { ownerId: requestedInput.ownerId, fundingIntentId: requestedInput.fundingIntentId };
  await assertSandboxConsent(deps, input);
  const form = await prepareStripeOnrampPrefill(deps.repository, { ...input, environment: 'TEST' });
  const address = form.get('wallet_addresses[base]')!;
  const reservation = await deps.store.reserve(input.ownerId, input.fundingIntentId, address);
  const existing = reservation.stripe_session_id;
  if (existing && !/^cos_[A-Za-z0-9_]+$/.test(existing)) throw new Error('Onramp binding invalid');
  const age = Date.now() - Date.parse(reservation.created_at);
  if (!existing && (!Number.isFinite(age) || age < -60000 || age > 23 * 3600000))
    throw new Error('Onramp reservation expired; reconciliation required');
  // The preceding reservation or binding lookup can outlive consent.
  await assertSandboxConsent(deps, input);
  const response = await deps.request(
    'https://api.stripe.com/v1/crypto/onramp_sessions' + (existing ? '/' + existing : ''),
    {
      method: existing ? 'GET' : 'POST',
      headers: {
        authorization: 'Bearer ' + deps.stripeTestKey,
        'content-type': 'application/x-www-form-urlencoded',
        'idempotency-key': 'nxn-onramp-test-' + input.fundingIntentId,
      },
      ...(existing ? {} : { body: form }),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) throw new Error('Onramp provider unavailable');
  const session = await response.json();
  const details = session?.transaction_details;
  if (
    session?.object !== 'crypto.onramp_session' ||
    session?.livemode !== false ||
    typeof session.id !== 'string' ||
    !/^cos_[A-Za-z0-9_]+$/.test(session.id) ||
    details?.destination_network !== 'base' ||
    details?.destination_currency !== 'usdc' ||
    !isExactSingleton(details.destination_networks, 'base') ||
    !isExactSingleton(details.destination_currencies, 'usdc') ||
    typeof details?.wallet_addresses?.base !== 'string' ||
    details.wallet_addresses.base.toLowerCase() !== address.toLowerCase() ||
    (details.wallet_address != null &&
      (typeof details.wallet_address !== 'string' ||
        details.wallet_address.toLowerCase() !== address.toLowerCase())) ||
    details?.lock_wallet_address !== true ||
    (existing && session.id !== existing) ||
    (session.status !== 'initialized' && !(existing && session.status === 'requires_payment')) ||
    typeof session.client_secret !== 'string' ||
    !session.client_secret.startsWith(session.id + '_secret_')
  )
    throw new Error('Onramp provider response invalid');
  await assertSandboxConsent(deps, input);
  const bound = await deps.store.bind(input.ownerId, input.fundingIntentId, session.id);
  if (bound.stripe_session_id !== session.id) throw new Error('Onramp binding invalid');
  await assertCurrentSandboxRoute(deps, input, address);
  await assertSandboxConsent(deps, input);
  // No client secret or payment credential is returned before durable association and a final consent check.
  return { sessionId: session.id, clientSecret: session.client_secret, state: 'reserved' as const };
}

function exactUsdcAtomic(value: unknown): string | null {
  if (typeof value !== 'string' || !/^[0-9]{1,40}(\.[0-9]{1,18})?$/.test(value)) return null;
  const [whole = '', rawFraction = ''] = value.split('.');
  const fraction = rawFraction.replace(/0+$/, '');
  if (fraction.length > 6) return null;
  const atomic = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
  return atomic > 0n ? atomic.toString() : null;
}

const providerStates = {
  initialized: 'AWAITING_CUSTOMER',
  requires_payment: 'AWAITING_PAYMENT',
  fulfillment_processing: 'PROVIDER_PROCESSING',
  fulfillment_complete: 'PROVIDER_REPORTED_DELIVERY',
  rejected: 'PROVIDER_REJECTED',
} as const;

/** Read-only provider claim; neither finality nor canonical settlement can be inferred. */
export async function observeSandboxOnrampSession(
  dependencies: SandboxOnrampDependencies,
  requestedInput: OnrampInput,
) {
  // Pin the server-selected credential, transport, and principal for this invocation.
  // Consent itself is deliberately read fresh at every authorization boundary.
  const deps = { ...dependencies, request: dependencies.request ?? fetch };
  const input = { ownerId: requestedInput.ownerId, fundingIntentId: requestedInput.fundingIntentId };
  await assertSandboxConsent(deps, input);
  const form = await prepareStripeOnrampPrefill(deps.repository, { ...input, environment: 'TEST' });
  const address = form.get('wallet_addresses[base]')!;
  const binding = await deps.store.findBound(input.ownerId, input.fundingIntentId);
  if (
    !binding ||
    binding.owner_id !== input.ownerId ||
    binding.funding_intent_id !== input.fundingIntentId ||
    binding.environment !== 'test' ||
    typeof binding.wallet_address !== 'string' ||
    binding.wallet_address.toLowerCase() !== address.toLowerCase() ||
    !binding.stripe_session_id ||
    !/^cos_[A-Za-z0-9_]+$/.test(binding.stripe_session_id)
  )
    throw new Error('Onramp binding unavailable');
  const sessionId = binding.stripe_session_id;
  // The preceding reservation or binding lookup can outlive consent.
  await assertSandboxConsent(deps, input);
  const response = await deps.request(
    'https://api.stripe.com/v1/crypto/onramp_sessions/' + sessionId,
    {
      method: 'GET',
      headers: { authorization: 'Bearer ' + deps.stripeTestKey },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok) throw new Error('Onramp provider unavailable');
  const session = await response.json();
  const details = session?.transaction_details;
  if (
    session?.object !== 'crypto.onramp_session' ||
    session?.livemode !== false ||
    session.id !== sessionId ||
    details?.destination_network !== 'base' ||
    details?.destination_currency !== 'usdc' ||
    !isExactSingleton(details.destination_networks, 'base') ||
    !isExactSingleton(details.destination_currencies, 'usdc') ||
    typeof details?.wallet_addresses?.base !== 'string' ||
    details.wallet_addresses.base.toLowerCase() !== address.toLowerCase() ||
    (details.wallet_address != null &&
      (typeof details.wallet_address !== 'string' ||
        details.wallet_address.toLowerCase() !== address.toLowerCase())) ||
    details?.lock_wallet_address !== true ||
    typeof session.status !== 'string' ||
    !Object.hasOwn(providerStates, session.status)
  )
    throw new Error('Onramp provider response invalid');
  // Recheck consent and route after the provider read before revealing any evidence.
  await assertSandboxConsent(deps, input);
  await assertCurrentSandboxRoute(deps, input, address);
  // A route read is asynchronous; consent may have expired or been revoked during it.
  await assertSandboxConsent(deps, input);
  const providerStatus = session.status as keyof typeof providerStates;
  const amountAtomic =
    providerStatus === 'fulfillment_complete' ? exactUsdcAtomic(details.destination_amount) : null;
  const transactionHash =
    providerStatus === 'fulfillment_complete' &&
    typeof details.transaction_id === 'string' &&
    /^0x[0-9a-fA-F]{64}$/.test(details.transaction_id) &&
    !/^0x0{64}$/i.test(details.transaction_id)
      ? details.transaction_id.toLowerCase()
      : null;
  return {
    sessionId,
    providerStatus,
    state: providerStates[providerStatus],
    asset: 'USDC' as const,
    network: 'BASE' as const,
    environment: 'TEST' as const,
    deliveryEvidence: amountAtomic && transactionHash ? { amountAtomic, transactionHash } : null,
    canonical: false as const,
    reconciled: false as const,
    spendabilityEstablished: false as const,
  };
}
