import { prepareStripeOnrampPrefill } from './stripe-onramp-prefill.js';
import type { FinancialRepository } from './financial-repository.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

export interface SandboxOnrampStore {
  reserve(owner: string, intent: string, address: string): Promise<{ stripe_session_id: string | null; created_at: string }>;
  bind(owner: string, intent: string, session: string): Promise<{ stripe_session_id: string }>;
}

export class SupabaseSandboxOnrampStore implements SandboxOnrampStore {
  constructor(private readonly url: string, private readonly secret: string, private readonly request = fetch) {}
  private async rpc<T>(name: string, body: object): Promise<T> {
    const result = await this.request(new URL('/rest/v1/rpc/' + name, this.url), {
      method: 'POST', headers: { ...supabaseServerHeaders(this.secret), 'content-type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    if (!result.ok) throw new Error('Onramp storage unavailable');
    return await result.json() as T;
  }
  reserve(owner: string, intent: string, address: string) {
    return this.rpc<{ stripe_session_id: string | null; created_at: string }>('reserve_stripe_onramp_sandbox', { p_owner: owner, p_intent: intent, p_address: address });
  }
  bind(owner: string, intent: string, session: string) {
    return this.rpc<{ stripe_session_id: string }>('bind_stripe_onramp_sandbox', { p_owner: owner, p_intent: intent, p_session: session });
  }
}

/** Explicitly isolated test adapter, never wired into live HTTP or ledger posting. */
export async function createSandboxOnrampSession(deps: {
  repository: Pick<FinancialRepository, 'getFundingIntent' | 'getDepositRoute'>;
  store: SandboxOnrampStore;
  sandboxApproved: boolean;
  stripeTestKey: string;
  request?: typeof fetch;
}, input: { ownerId: string; fundingIntentId: string; consented: boolean }) {
  if (!deps.sandboxApproved || !input.consented || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(deps.stripeTestKey)) throw new Error('Onramp sandbox unavailable');
  const form = await prepareStripeOnrampPrefill(deps.repository, { ...input, environment: 'TEST' });
  const address = form.get('wallet_addresses[base]')!;
  const reservation = await deps.store.reserve(input.ownerId, input.fundingIntentId, address);
  const existing = reservation.stripe_session_id;
  if (existing && !/^cos_[A-Za-z0-9_]+$/.test(existing)) throw new Error('Onramp binding invalid');
  const age = Date.now() - Date.parse(reservation.created_at);
  if (!existing && (!Number.isFinite(age) || age < -60000 || age > 23 * 3600000)) throw new Error('Onramp reservation expired; reconciliation required');
  const response = await (deps.request ?? fetch)('https://api.stripe.com/v1/crypto/onramp_sessions' + (existing ? '/' + existing : ''), {
    method: existing ? 'GET' : 'POST',
    headers: { authorization: 'Bearer ' + deps.stripeTestKey, 'content-type': 'application/x-www-form-urlencoded', 'idempotency-key': 'nxn-onramp-test-' + input.fundingIntentId },
    ...(existing ? {} : { body: form }), signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Onramp provider unavailable');
  const session = await response.json();
  const details = session?.transaction_details;
  if (session?.livemode !== false || typeof session.id !== 'string' || !/^cos_[A-Za-z0-9_]+$/.test(session.id)
    || details?.destination_network !== 'base' || details?.destination_currency !== 'usdc'
    || typeof details?.wallet_addresses?.base !== 'string' || details.wallet_addresses.base.toLowerCase() !== address.toLowerCase() || (details.wallet_address != null && (typeof details.wallet_address !== 'string' || details.wallet_address.toLowerCase() !== address.toLowerCase())) || details?.lock_wallet_address !== true || (existing && session.id !== existing)
    || session.status !== 'initialized' || typeof session.client_secret !== 'string' || !session.client_secret.startsWith(session.id + '_secret_'))
    throw new Error('Onramp provider response invalid');
  const bound = await deps.store.bind(input.ownerId, input.fundingIntentId, session.id);
  if (bound.stripe_session_id !== session.id) throw new Error('Onramp binding invalid');
  // No client secret or payment credential is returned before durable association.
  return { sessionId: session.id, clientSecret: session.client_secret, state: 'reserved' as const };
}
