import { COLLECTIONS } from './invest.ts';
import { SITE } from './site.ts';

export type PublicRouteClass =
  | 'canonical-indexable'
  | 'public-supporting-noindex'
  | 'authentication-system'
  | 'generated-metadata-asset'
  | 'legacy-redirect'
  | 'external-product'
  | 'dead-obsolete';

export type NavigationLink = {
  readonly label: string;
  readonly href: string;
  readonly description: string;
};

export const CAPITAL_LINKS = [
  {
    label: 'Capital',
    href: '/capital',
    description: 'Neptlium Capital for individual investors, portfolios and wealth context.',
  },
  {
    label: 'Investments',
    href: '/investments',
    description: 'Explore investment ideas, understand what they aim to achieve and examine their risks.',
  },
  {
    label: 'Portfolio',
    href: '/portfolio',
    description: 'See what makes up a portfolio and understand how its parts relate.',
  },
  {
    label: 'Allocation',
    href: '/allocation',
    description: 'Explore how different ways of arranging capital relate to your goals.',
  },
  {
    label: 'Intelligence',
    href: '/intelligence',
    description: 'Put financial information, research and uncertainty in perspective.',
  },
] as const satisfies readonly NavigationLink[];

export const TREASURY_LINKS = [
  {
    label: 'Treasury',
    href: '/treasury',
    description: 'Neptlium Treasury for organizational capital and financial operations.',
  },
  {
    label: 'Liquidity',
    href: '/treasury',
    description:
      'Understand business liquidity, stablecoins, movement, settlement and reconciliation.',
  },
  {
    label: 'Payments',
    href: '/payments',
    description: 'Govern payment intent, authority, progression and evidence.',
  },
] as const satisfies readonly NavigationLink[];

export const INSTITUTIONAL_LINKS = [
  {
    label: 'Institutional',
    href: '/institutional',
    description: 'The planned Neptlium environment for funds, family offices and asset managers.',
  },
] as const satisfies readonly NavigationLink[];

export const INFRASTRUCTURE_LINKS = [
  {
    label: 'Infrastructure',
    href: '/infrastructure',
    description: 'Neptlium Pay, API and developer infrastructure.',
  },
  {
    label: 'Documentation',
    href: 'https://docs.neptlium.com',
    description: 'Developer documentation and integration contracts.',
  },
  {
    label: 'Status',
    href: 'https://status.neptlium.com',
    description: 'Public service-status information.',
  },
] as const satisfies readonly NavigationLink[];

export const PERSONAL_LINKS = CAPITAL_LINKS;
export const BUSINESS_LINKS = TREASURY_LINKS;

// Commercial inquiry categories, not a claim of live financial services.
export const COMMERCIAL_SOLUTIONS = [
  { label: 'Global Payments', href: '/payments', description: 'Explore payment coordination, movement records and reconciliation.' },
  { label: 'Business Treasury', href: '/treasury', description: 'Explore liquidity visibility, obligations and organizational controls.' },
  { label: 'Financial Operations', href: '/solutions/treasury-coordination', description: 'Connect financial context, approvals and operating workflows.' },
  { label: 'Investment Solutions', href: '/investments', description: 'Explore investment research, objectives and risk context.' },
  { label: 'Hedge Fund Solutions', href: '/institutional', description: 'Discuss complex mandates and institutional reporting requirements.' },
  { label: 'Wealth Infrastructure', href: '/portfolio', description: 'Explore portfolio composition and capital visibility.' },
  { label: 'Tokenized Assets', href: '/infrastructure', description: 'Discuss digital-asset infrastructure requirements and eligibility.' },
] as const satisfies readonly NavigationLink[];

// This register describes public positioning, not a financial authorization or go-live register.
export const PUBLIC_OFFERINGS = [
  {
    label: 'Neptlium Capital', href: '/capital', classification: 'product', division: 'Capital',
    audience: 'Individuals', availability: 'account-access-described',
    description: 'Understand your investments, portfolio and capital in context.',
    conversion: { label: 'Explore Capital', href: '/capital' }, disclosure: '/risk-disclosure',
  },
  {
    label: 'Neptlium Treasury', href: '/treasury', classification: 'product', division: 'Treasury',
    audience: 'Businesses', availability: 'account-access-described',
    description: 'Bring business finances, liquidity and payment requirements into focus.',
    conversion: { label: 'Explore Treasury', href: '/treasury' }, disclosure: '/terms',
  },
  {
    label: 'Neptlium Institutional', href: '/institutional', classification: 'planned offering', division: 'Institutional',
    audience: 'Funds, family offices and asset managers', availability: 'planned',
    description: 'A developing direction for professional financial needs and complex organizations.',
    conversion: { label: 'Discuss requirements', href: '/contact' }, disclosure: '/risk-disclosure',
  },
  ...CAPITAL_LINKS.filter((link) => link.href !== '/capital').map((link) => ({
    ...link, classification: 'capability' as const, division: 'Capital', audience: 'Individuals',
    availability: 'information-only' as const, conversion: { label: 'Explore information', href: link.href }, disclosure: '/risk-disclosure',
  })),
  ...TREASURY_LINKS.filter((link) => link.label !== 'Treasury').map((link) => ({
    ...link, classification: 'capability' as const, division: 'Treasury', audience: 'Businesses',
    availability: 'conditional' as const, conversion: { label: 'Discuss requirements', href: '/contact' }, disclosure: '/terms',
  })),
  ...INFRASTRUCTURE_LINKS.map((link) => ({
    ...link, classification: 'service resource' as const, division: 'Infrastructure', audience: 'Developers',
    availability: 'information-only' as const, conversion: { label: 'Explore information', href: link.href }, disclosure: '/terms',
  })),
  { label: 'Pay', href: SITE.payUrl, classification: 'service resource', division: 'Infrastructure',
    audience: 'Payment users', availability: 'conditional', description: 'Payment interaction surface; availability depends on the specific supported payment.',
    conversion: { label: 'Discuss requirements', href: '/contact' }, disclosure: '/terms' },
  ...COMMERCIAL_SOLUTIONS.map((link) => ({
    ...link, classification: 'commercial inquiry' as const,
    division: link.href === '/institutional' ? 'Institutional' : ['/investments', '/portfolio'].includes(link.href) ? 'Capital' : link.href === '/infrastructure' ? 'Infrastructure' : 'Treasury',
    audience: 'Prospective customers', availability: 'inquiry-only' as const,
    conversion: { label: 'Discuss requirements', href: '/contact' }, disclosure: '/risk-disclosure',
  })),
] as const;

export const PRODUCTS = PUBLIC_OFFERINGS.filter((offering) => offering.classification === 'product');

export const PRIMARY_PRODUCTS = PRODUCTS;

export const SOLUTIONS = [
  {
    label: 'Capital visibility',
    href: '/solutions/capital-visibility',
    description: 'Understand capital across accounts, positions and liquidity.',
  },
  {
    label: 'Treasury coordination',
    href: '/solutions/treasury-coordination',
    description: 'Connect liquidity, obligations and funding context.',
  },
] as const satisfies readonly NavigationLink[];

export const INSIGHTS = [
  {
    label: 'Insights',
    href: '/insights',
    description: 'Investing, markets, capital, treasury, payments, risk and technology.',
  },
  {
    label: 'Learn',
    href: '/learn',
    description: 'Clear explanations of financial and operating concepts.',
  },
  {
    label: 'Research',
    href: '/research',
    description: 'Substantive Neptlium research when original publications are available.',
  },
] as const satisfies readonly NavigationLink[];

export const RESOURCES = [
  INSIGHTS[1],
  INSIGHTS[2],
  {
    label: 'Security',
    href: '/security',
    description: 'Identity, authorization, financial authority, evidence and reconciliation.',
  },
  {
    label: 'Trust',
    href: '/trust',
    description: 'How evidence, uncertainty, authority and consequence are represented.',
  },
] as const satisfies readonly NavigationLink[];

export const COMPANY = [
  {
    label: 'Company',
    href: '/company',
    description:
      'Meet the company behind Neptlium Capital and Treasury.',
  },
  { label: 'Leadership & partnerships', href: '/company/leadership', description: 'Executive responsibilities, governance and collaboration.' },
  { label: 'Contact', href: '/contact', description: 'Start a conversation with Neptlium.' },
] as const satisfies readonly NavigationLink[];

export const PRIMARY_COMPANY = COMPANY;

// Public product discovery is distinct from the long-term product-family architecture.
export const PRODUCT_LINKS = PRODUCTS;

// Three financial journeys: supporting capabilities are progressively disclosed.
export const PRIMARY_SOLUTIONS = [
  { label: 'Capital', href: '/capital', description: 'Investing and wealth-related objectives.' },
  { label: 'Treasury', href: '/treasury', description: 'Business finances and payments.' },
  { label: 'Institutional', href: '/institutional', description: 'Planned professional financial solutions.' },
] as const satisfies readonly NavigationLink[];

// Capabilities each journey owns. They are progressively disclosed inside the two primary
// menus, the mobile sheet and the footer; they never become competing top-level products.
export const CAPITAL_CAPABILITIES = CAPITAL_LINKS.filter((link) => link.href !== '/capital');

export const TREASURY_CAPABILITIES = [
  { label: 'Payments', href: '/payments', description: 'Understand recipients, payment requests, approvals and progress.' },
  { label: 'Financial operations', href: '/solutions/treasury-coordination', description: 'Consider cash needs, upcoming obligations and team responsibilities together.' },
  { label: 'Financial visibility', href: '/solutions/capital-visibility', description: 'Understand where business finances stand and which information is still missing.' },
] as const satisfies readonly NavigationLink[];

export const LEARNING_RESOURCES = [
  { label: 'Learn', href: '/learn', description: 'Financial concepts explained plainly.' },
  { label: 'Research', href: '/research', description: 'Read investment themes and discover our approach to research.' },
  { label: 'Security', href: '/security', description: 'Understand account access, financial permissions and security responsibilities.' },
  { label: 'Brand assets', href: '/company/brand', description: 'Official logo, wordmark and icon downloads.' },
] as const satisfies readonly NavigationLink[];

export type NavigationGroup = { readonly label: string; readonly links: readonly NavigationLink[] };

/** A primary navigation domain: a real overview route plus progressively disclosed groups. */
export type NavigationSection = {
  readonly label: string;
  readonly href: string;
  readonly description: string;
  /** Described menus pair each link with a sentence; compact menus are label-only directories. */
  readonly density: 'described' | 'compact';
  readonly groups: readonly NavigationGroup[];
};

// Products are the two account journeys and their capabilities, plus technical infrastructure.
// Availability qualifiers stay in PUBLIC_OFFERINGS; menus describe, they do not certify.
export const PRODUCT_GROUPS = [
  { label: 'For individuals', links: CAPITAL_LINKS },
  { label: 'For organizations', links: [
    TREASURY_LINKS[0],
    { label: 'Payments', href: '/payments', description: 'Recipients, payment requests, approvals and progress in one record.' },
  ] },
  { label: 'Infrastructure', links: [
    { label: 'Infrastructure', href: '/infrastructure', description: 'Pay, API and developer infrastructure for building with Neptlium.' },
    { label: 'Developer documentation', href: SITE.docsUrl, description: 'Integration guidance and capability contracts.' },
    { label: 'System status', href: SITE.statusUrl, description: 'Public service-status information.' },
  ] },
] as const satisfies readonly NavigationGroup[];

export const SOLUTION_GROUPS = [
  { label: 'By audience', links: [
    { label: 'Individuals', href: '/capital', description: 'Investing, portfolios and personal capital objectives.' },
    { label: 'Organizations', href: '/treasury', description: 'Business finances, liquidity, payments and approvals.' },
    { label: 'Institutional · Planned', href: '/institutional', description: 'A developing direction for funds, family offices and asset managers.' },
  ] },
  { label: 'By objective', links: [
    { label: 'Capital visibility', href: '/solutions/capital-visibility', description: 'Understand where finances stand and which information is still missing.' },
    { label: 'Treasury coordination', href: '/solutions/treasury-coordination', description: 'Consider cash needs, obligations and responsibilities together.' },
    { label: 'Governed allocation', href: '/allocation', description: 'Keep modeled, proposed, approved and completed decisions distinct.' },
  ] },
] as const satisfies readonly NavigationGroup[];

export const RESOURCE_GROUPS = [
  { label: 'Learn', links: [
    LEARNING_RESOURCES[0],
    { label: 'Investment research', href: '/investments', description: 'Editorial collections on the themes shaping markets.' },
    LEARNING_RESOURCES[1],
  ] },
  { label: 'Support', links: [
    { label: 'Help and contact', href: '/contact', description: 'Choose the right conversation, or return to your account.' },
    { label: 'Developer documentation', href: SITE.docsUrl, description: 'Integration guidance and capability contracts.' },
    { label: 'System status', href: SITE.statusUrl, description: 'Public service-status information.' },
  ] },
] as const satisfies readonly NavigationGroup[];

export const COMPANY_GROUPS = [
  { label: 'Neptlium', links: [
    { label: 'About Neptlium', href: '/company', description: 'Our purpose and direction.' },
    { label: 'Our approach', href: '/company#our-approach', description: 'Clarity, responsibility and thoughtful technology.' },
    { label: 'Leadership & partnerships', href: '/company/leadership', description: 'Responsibilities, governance and collaboration.' },
    LEARNING_RESOURCES[3],
    { label: 'Contact', href: '/contact', description: 'Speak with Neptlium.' },
  ] },
  { label: 'Trust', links: [
    { label: 'Trust and responsibility', href: '/trust', description: 'Privacy, security, limitations and financial risk.' },
    LEARNING_RESOURCES[2],
  ] },
] as const satisfies readonly NavigationGroup[];

// Insights has no published original articles; it is not a primary destination.
export const NAVIGATION: readonly NavigationSection[] = [
  { label: 'Products', href: '/products', description: 'Capital for individuals, Treasury for organizations and the infrastructure beneath them.', density: 'described', groups: PRODUCT_GROUPS },
  { label: 'Solutions', href: '/solutions', description: 'Find the financial experience that fits your objectives.', density: 'described', groups: SOLUTION_GROUPS },
  { label: 'Resources', href: '/learn', description: 'Education, research and support for the decisions ahead.', density: 'compact', groups: RESOURCE_GROUPS },
  { label: 'Company', href: '/company', description: 'Discover Neptlium, our approach and how we earn trust.', density: 'compact', groups: COMPANY_GROUPS },
];

export const FOOTER_NAVIGATION = [
  { label: 'Products', href: '/products', links: [
    { label: 'Capital', href: '/capital' },
    ...CAPITAL_CAPABILITIES,
    { label: 'Treasury', href: '/treasury' },
    { label: 'Payments', href: '/payments' },
  ] },
  { label: 'Solutions', href: '/solutions', links: [
    { label: 'All solutions', href: '/solutions' },
    ...SOLUTION_GROUPS[0].links,
    ...SOLUTION_GROUPS[1].links.slice(0, 2),
  ] },
  { label: 'Resources', href: '/learn', links: [
    { label: 'Learn', href: '/learn' },
    { label: 'Investment research', href: '/investments' },
    { label: 'Research', href: '/research' },
    { label: 'Insights', href: '/insights' },
    { label: 'Support', href: '/contact' },
  ] },
  { label: 'Company', href: '/company', links: [
    ...COMPANY_GROUPS[0].links,
    { label: 'Trust and responsibility', href: '/trust' },
    { label: 'Security', href: '/security' },
    { label: 'Press', href: '/press' },
  ] },
] as const;

// Technical and service destinations remain discoverable without competing with products.
export const FOOTER_UTILITY_LINKS = [
  { label: 'How Neptlium works', href: '/platform' },
  { label: 'Infrastructure', href: '/infrastructure' },
  { label: 'Developer docs', href: SITE.docsUrl },
  { label: 'Pay', href: SITE.payUrl },
] as const;

export const INDEXABLE_ROUTES = [
  '/',
  '/capital',
  '/institutional',
  '/intelligence',
  '/infrastructure',
  '/platform',
  '/investments',
  ...COLLECTIONS.map(({ slug }) => `/investments/${slug}` as const),
  '/portfolio',
  '/allocation',
  '/treasury',
  '/payments',
  '/company',
  '/company/leadership',
  '/learn',
  '/security',
  '/trust',
  '/contact',
  '/accessibility',
  '/solutions',
  '/solutions/capital-visibility',
  '/solutions/treasury-coordination',
] as const;

export const ROUTE_POLICY: Readonly<Record<string, PublicRouteClass>> = {
  ...Object.fromEntries(
    COLLECTIONS.map(({ slug }) => [`/investments/${slug}`, 'canonical-indexable' as const]),
  ),
  '/': 'canonical-indexable',
  '/personal': 'legacy-redirect',
  '/business': 'legacy-redirect',
  '/capital': 'canonical-indexable',
  '/institutional': 'canonical-indexable',
  '/intelligence': 'canonical-indexable',
  '/infrastructure': 'canonical-indexable',
  '/platform': 'canonical-indexable',
  '/investments': 'canonical-indexable',
  '/portfolio': 'canonical-indexable',
  '/allocation': 'canonical-indexable',
  '/treasury': 'canonical-indexable',
  '/payments': 'canonical-indexable',
  '/insights': 'public-supporting-noindex',
  '/company': 'canonical-indexable',
  '/company/leadership': 'canonical-indexable',
  '/learn': 'canonical-indexable',
  '/security': 'canonical-indexable',
  '/trust': 'canonical-indexable',
  '/contact': 'canonical-indexable',
  '/accessibility': 'canonical-indexable',
  '/docs': 'external-product',
  '/status': 'external-product',
  '/solutions': 'canonical-indexable',
  '/solutions/capital-visibility': 'canonical-indexable',
  '/solutions/treasury-coordination': 'canonical-indexable',
  '/solutions/allocation-workflows': 'legacy-redirect',
  '/solutions/governance-control': 'legacy-redirect',
  '/products': 'public-supporting-noindex',
  '/products/infrastructure': 'legacy-redirect',
  '/products/capital-account': 'legacy-redirect',
  '/products/treasury': 'legacy-redirect',
  '/products/allocation': 'legacy-redirect',
  '/products/portfolio-intelligence': 'legacy-redirect',
  '/products/performance': 'public-supporting-noindex',
  '/products/capital-universe': 'public-supporting-noindex',
  '/about': 'legacy-redirect',
  '/research': 'public-supporting-noindex',
  '/resources': 'legacy-redirect',
  '/pricing': 'public-supporting-noindex',
  '/press': 'public-supporting-noindex',
  '/company/brand': 'public-supporting-noindex',
  '/privacy': 'public-supporting-noindex',
  '/terms': 'public-supporting-noindex',
  '/cookie-policy': 'public-supporting-noindex',
  '/risk-disclosure': 'public-supporting-noindex',
  '/e-delivery': 'public-supporting-noindex',
  '/aml-kyc': 'public-supporting-noindex',
  '/complaints': 'public-supporting-noindex',
  '/legal': 'public-supporting-noindex',
  '/auth/access-denied': 'authentication-system',
  '/auth/create-account': 'authentication-system',
  '/auth/forgot-password': 'authentication-system',
  '/auth/loading': 'authentication-system',
  '/auth/reset-password': 'authentication-system',
  '/auth/session-expired': 'authentication-system',
  '/auth/sign-in': 'authentication-system',
  '/auth/verify-email': 'authentication-system',
  '/maintenance': 'authentication-system',
  '/_not-found': 'authentication-system',
  '/robots.txt': 'generated-metadata-asset',
  '/sitemap.xml': 'generated-metadata-asset',
  '/opengraph-image': 'generated-metadata-asset',
  '/apple-icon': 'generated-metadata-asset',
  '/icon.svg': 'generated-metadata-asset',
  '/capital-account': 'legacy-redirect',
  '/portfolio-intelligence': 'legacy-redirect',
  '/performance': 'dead-obsolete',
  '/capital-universe': 'dead-obsolete',
  '/capital-activity': 'legacy-redirect',
  '/neptlium-link': 'legacy-redirect',
} as const;
