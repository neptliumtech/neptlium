import { COLLECTIONS } from './invest.ts';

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
    label: 'Investing',
    href: '/investments',
    description: 'Evaluate investment structure, objective, risk, liquidity and documentation.',
  },
  {
    label: 'Portfolio',
    href: '/portfolio',
    description: 'Understand positions, valuation context, allocation, activity and reporting.',
  },
  {
    label: 'Allocation',
    href: '/allocation',
    description: 'Understand how capital is distributed across the portfolio.',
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

export const PRODUCTS = [
  {
    label: 'Neptlium Capital',
    href: '/capital',
    description: 'Personal investing, portfolio and wealth context.',
  },
  {
    label: 'Neptlium Treasury',
    href: '/treasury',
    description: 'Business treasury, payments, stablecoins, approvals and policies.',
  },
  {
    label: 'Neptlium Institutional',
    href: '/institutional',
    description: 'Planned capital systems for complex organizations.',
  },
  {
    label: 'Neptlium Infrastructure',
    href: '/infrastructure',
    description: 'Pay, API and developer infrastructure.',
  },
] as const satisfies readonly NavigationLink[];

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
      'Neptlium is a capital operating platform spanning Capital, Treasury, Institutional and Infrastructure.',
  },
  { label: 'Leadership & partnerships', href: '/company/leadership', description: 'Executive responsibilities, governance and collaboration.' },
  { label: 'Contact', href: '/contact', description: 'Start a conversation with Neptlium.' },
] as const satisfies readonly NavigationLink[];

export const PRIMARY_COMPANY = COMPANY;

export const PRODUCT_LINKS = [
  {
    label: 'Capital',
    href: '/capital',
    description: 'Understand capital, availability and governed movement.',
  },
  {
    label: 'Portfolio',
    href: '/portfolio',
    description: 'Understand positions, ownership and portfolio context.',
  },
  {
    label: 'Investments',
    href: '/investments',
    description: 'Understand how eligible capital can be put to work.',
  },
  {
    label: 'Treasury',
    href: '/treasury',
    description: 'Operate organizational capital with control.',
  },
  {
    label: 'Intelligence',
    href: '/intelligence',
    description: 'Decision support grounded in evidence and context.',
  },
  {
    label: 'Infrastructure',
    href: '/infrastructure',
    description: 'Build on governed Neptlium primitives.',
  },
] as const satisfies readonly NavigationLink[];

export const NAVIGATION = [
  { label: 'Solutions', href: '/solutions', description: 'Explore financial needs and commercial solutions.', links: COMMERCIAL_SOLUTIONS },
  { label: 'Products', href: '/platform', description: 'Explore connected Neptlium capabilities.', links: PRODUCT_LINKS },
  { label: 'Platform', href: '/infrastructure', description: 'Technology, institutional architecture and safeguards.', links: [...INFRASTRUCTURE_LINKS, ...INSTITUTIONAL_LINKS, RESOURCES[2]] },
  { label: 'Resources', href: '/insights', description: 'Research, learning and financial perspectives.', links: INSIGHTS },
  { label: 'Company', href: '/company', description: 'Meet Neptlium and explore our approach.', links: COMPANY },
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
  '/insights',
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
  '/insights': 'canonical-indexable',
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
