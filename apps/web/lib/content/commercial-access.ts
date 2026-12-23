import { SITE } from './site.ts';

/**
 * Public editorial access information, not a membership catalog, price book,
 * contractual offer, eligibility decision or checkout authority.
 * The owning commercial catalog must be approved and integrated before
 * publishing a price, benefit, discount or purchase action.
 */
export const ACCESS_PATHS = [
  {
    title: 'Individuals', audience: 'Capital', detail: 'Explore research and create a personal account. Financial services and eligibility are assessed separately.',
    action: { label: 'Create an account', href: SITE.personalSignUpUrl },
    secondary: { label: 'Explore Capital', href: '/capital' },
  },
  {
    title: 'Businesses', audience: 'Treasury', detail: 'Discuss payment, liquidity and operational requirements. Existing organizations can return to Treasury.',
    action: { label: 'Discuss Treasury', href: '/contact#treasury' },
    secondary: { label: 'Treasury access', href: SITE.businessAppUrl },
  },
  {
    title: 'Organizations', audience: 'Institutional', detail: 'Discuss professional financial needs and our planned institutional direction. An inquiry is not a service agreement.',
    action: { label: 'Discuss requirements', href: '/contact#institutional' },
    secondary: { label: 'Explore Institutional', href: '/institutional' },
  },
] as const;

export const COMMERCIAL_TERMS = [
  {
    id: 'memberships', title: 'Memberships',
    summary: 'Account access and paid membership are different.',
    detail: 'Membership pricing and benefits are not offered for purchase here. Any paid membership must specify its price, billing period, benefits, renewal and cancellation conditions.',
    status: 'No published membership offer',
  },
  {
    id: 'offers', title: 'Offers and concessions',
    summary: 'Promotions and fee concessions require their own terms.',
    detail: 'No introductory discount, cashback or promotional reward is offered here. An applicable offer must identify eligible customers, covered fees, exclusions, limits and validity.',
    status: 'No published promotion',
  },
  {
    id: 'investments', title: 'Investment costs',
    summary: 'Research is separate from investment fees and eligibility.',
    detail: 'Proposed investment families are educational concepts, not purchasable products. Pricing, minimums, liquidity and investment eligibility must be established for each actual offering.',
    status: 'Research only',
  },
  {
    id: 'business', title: 'Business and institutional terms',
    summary: 'Start with the requirements of your organization.',
    detail: 'Supported services, geography, fees, limits and obligations depend on the applicable organization and service agreement. An inquiry does not establish an entitlement.',
    status: 'Discuss requirements',
  },
] as const;
