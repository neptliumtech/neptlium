import { membershipCatalog } from '@neptlium/config/membership-catalog';
import { supabaseServerHeaders } from './supabase-server-headers.js';

export const publicMembershipCatalog = membershipCatalog;

type PaidPlan = 'plus' | 'pro';
type Interval = 'month' | 'year';
interface Reservation { customer: string; stripe_session_id: string | null; created_at: string }
export interface SandboxCheckoutStore {
  reserve(owner: string, plan: PaidPlan, interval: Interval, price: string): Promise<Reservation>;
  bind(owner: string, session: string): Promise<string>;
}
export class SupabaseSandboxCheckoutStore implements SandboxCheckoutStore {
  constructor(private readonly url: string, private readonly key: string, private readonly request = fetch) {}
  private async rpc<T>(name: string, payload: object): Promise<T> {
    const response = await this.request(new URL('/rest/v1/rpc/' + name, this.url), {
      method: 'POST', headers: { ...supabaseServerHeaders(this.key), 'content-type': 'application/json' },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Membership storage unavailable');
    return await response.json() as T;
  }
  reserve(owner: string, plan: PaidPlan, interval: Interval, price: string) {
    return this.rpc<Reservation>('reserve_nxn_com_002_sandbox_checkout', { p_owner: owner, p_plan: plan, p_interval: interval, p_price: price });
  }
  bind(owner: string, session: string) {
    return this.rpc<string>('bind_nxn_com_002_sandbox_checkout', { p_owner: owner, p_session: session });
  }
}

/** Isolated sandbox only. Not a customer buying path or entitlement grant. */
export async function createSandboxMembershipCheckout(deps: {
  approved: boolean;
  stripeTestKey: string;
  priceIds: Readonly<Record<PaidPlan, Readonly<Record<Interval, string>>>>;
  store: SandboxCheckoutStore;
  request?: typeof fetch;
}, input: { ownerId: string; plan: PaidPlan; interval: Interval; consented: boolean }) {
  if (!deps.approved || !input.consented || !/^(sk|rk)_test_[A-Za-z0-9]+$/.test(deps.stripeTestKey))
    throw new Error('Membership sandbox unavailable');
  if (!['plus','pro'].includes(input.plan) || !['month','year'].includes(input.interval)) throw new Error('Invalid membership selection');
  const plan = membershipCatalog.plans.find(p => p.id === input.plan)!;
  const amount = input.interval === 'month' ? plan.monthlyPriceMinor : plan.annualPriceMinor;
  const price = deps.priceIds[input.plan]?.[input.interval];
  if (!price || !/^price_[A-Za-z0-9_]+$/.test(price)) throw new Error('Membership price unconfigured');
  const stripe = async (path: string, options: RequestInit = {}) => {
    const response = await (deps.request ?? fetch)('https://api.stripe.com/v1/' + path, {
      ...options, headers: { authorization: 'Bearer ' + deps.stripeTestKey, 'stripe-version': '2026-11-18.endive', ...options.headers },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Membership provider unavailable');
    return await response.json();
  };
  const verified = await stripe('prices/' + price);
  if (verified.id !== price || verified.livemode !== false || verified.active !== true || verified.currency !== 'usd'
    || verified.type !== 'recurring' || verified.billing_scheme !== 'per_unit' || verified.unit_amount !== amount
    || verified.recurring?.interval !== input.interval || verified.recurring.interval_count !== 1 || verified.recurring.usage_type !== 'licensed')
    throw new Error('Membership price mismatch');
  const reservation = await deps.store.reserve(input.ownerId, input.plan, input.interval, price);
  const existing = reservation.stripe_session_id;
  if (!/^cus_[A-Za-z0-9_]+$/.test(reservation.customer) || (existing && !/^cs_test_[A-Za-z0-9_]+$/.test(existing))) throw new Error('Membership binding invalid');
  const age = Date.now() - Date.parse(reservation.created_at);
  if (!existing && (!Number.isFinite(age) || age < -60000 || age > 23 * 3600000)) throw new Error('Checkout reservation expired; reconciliation required');
  const form = new URLSearchParams({
    mode:'subscription', customer:reservation.customer, 'line_items[0][price]':price, 'line_items[0][quantity]':'1',
    success_url:'http://localhost:3001/dashboard/membership', cancel_url:'http://localhost:3001/dashboard/membership',
    // Deliberately omit legacy plan and user_id metadata, including in subscription details.
    'metadata[catalog_version]':membershipCatalog.version, 'metadata[plan_id]':input.plan,
    'subscription_data[metadata][catalog_version]':membershipCatalog.version,
    'subscription_data[metadata][plan_id]':input.plan,
  });
  const session = existing ? await stripe('checkout/sessions/' + existing) : await stripe('checkout/sessions', {
    method:'POST', headers:{'content-type':'application/x-www-form-urlencoded','idempotency-key':'nxn-com-002-test-' + input.ownerId},body:form,
  });
  if (session.livemode !== false || typeof session.id !== 'string' || !/^cs_test_[A-Za-z0-9_]+$/.test(session.id)
    || (existing && session.id !== existing) || session.customer !== reservation.customer || session.mode !== 'subscription'
    || session.status !== 'open' || session.metadata?.catalog_version !== membershipCatalog.version || session.metadata?.plan_id !== input.plan)
    throw new Error('Membership provider response invalid');
  const url = new URL(session.url);
  if (url.origin !== 'https://checkout.stripe.com' || url.username || url.password) throw new Error('Membership checkout URL invalid');
  if (await deps.store.bind(input.ownerId, session.id) !== session.id) throw new Error('Membership binding invalid');
  return { sessionId: session.id, checkoutUrl: url.toString(), state:'checkout_open' as const };
}
