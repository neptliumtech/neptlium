/**
 * NXN-COM-001 paid memberships. Essential is stored as the existing `free` value and is never billed. Legacy `pro`/`elite`
 * remain in the database enum for historical rows but are not accepted from new Stripe events.
 */
export const MEMBERSHIP_PAID_PLANS = ['premium', 'private', 'signature', 'institutional'] as const;
export type MembershipPaidPlan = (typeof MEMBERSHIP_PAID_PLANS)[number];
export type StripeSubscriptionPlan = 'free' | MembershipPaidPlan;
export type StripeSubscriptionStatus =
  | 'active'
  | 'canceled'
  | 'past_due'
  | 'trialing'
  | 'incomplete'
  | 'incomplete_expired'
  | 'unpaid'
  | 'paused';

export type StripeSubscriptionMutation =
  | {
      kind: 'activate_checkout';
      userId: string;
      plan: MembershipPaidPlan;
      customerId: string;
      subscriptionId: string;
    }
  | {
      kind: 'sync_subscription';
      customerId: string;
      subscriptionId: string;
      userId?: string;
      plan?: MembershipPaidPlan;
      status: StripeSubscriptionStatus;
    };

export type StripeSubscriptionCommand = StripeSubscriptionMutation & { eventCreated: number; eventId: string; environment: 'test' | 'live' };
