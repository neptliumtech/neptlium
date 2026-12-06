export const SITE = {
  name: 'Neptlium',
  url: 'https://neptlium.com',
  domain: 'neptlium.com',
  positioning: 'Capital, intelligently managed.',
  description:
    'Neptlium is a financial technology company focused on investing, personal capital and business finances, with a developing institutional direction.',
  supportEmail: 'support@neptlium.com',
  personalAppUrl: 'https://app.neptlium.com',
  personalSignInUrl: 'https://app.neptlium.com/auth/sign-in',
  personalSignUpUrl: 'https://app.neptlium.com/auth/sign-up',
  businessAppUrl: 'https://treasury.neptlium.com',
  payUrl: 'https://pay.neptlium.com',
  apiUrl: 'https://api.neptlium.com',
  docsUrl: 'https://docs.neptlium.com',
  adminUrl: 'https://admin.neptlium.com',
  statusUrl: 'https://status.neptlium.com',
  signInUrl: 'https://app.neptlium.com/auth/sign-in',
  signUpUrl: 'https://app.neptlium.com/auth/sign-up',
  accessUrl: 'https://app.neptlium.com/auth/sign-up',
  publicAccessUrl: 'https://app.neptlium.com/auth/sign-up',
  businessAccessUrl: 'https://treasury.neptlium.com',
  publicAccessLabel: 'Get started',
  exploreUrl: '/solutions',
  exploreLabel: 'Explore solutions',
  copyright: '© 2026 Neptlium. All rights reserved.',
} as const;

// Owner-provided public profiles. One registry for visible links and organization metadata.
export const SOCIAL_PROFILES = [
  { label: 'Bluesky', icon: 'bluesky', href: 'https://bsky.app/profile/neptlium.bsky.social' },
  { label: 'X', icon: 'x', href: 'https://x.com/Neptlium' },
  { label: 'YouTube', icon: 'youtube', href: 'https://youtube.com/@neptlium?si=fJ7q0r18UCoxjJth' },
  { label: 'TikTok', icon: 'tiktok', href: 'https://www.tiktok.com/@neptlium?_r=1&_t=ZS-98quVuRhCNt' },
  { label: 'Substack', icon: 'substack', href: 'https://substack.com/@neptlium?utm_source=share&utm_medium=android&r=9hpcv5' },
  { label: 'Facebook', icon: 'facebook', href: 'https://www.facebook.com/share/1GVZB19pTu/' },
] as const;

// A source repository is a community destination, not an organization identity profile.
export const FOOTER_SOCIAL_LINKS = [
  ...SOCIAL_PROFILES,
  { label: 'GitHub', icon: 'github', href: 'https://github.com/neptliumtech/neptlium' },
] as const;

export const DISCLOSURES = {
  general:
    'Information presented by Neptlium is for informational purposes and does not constitute investment, legal, tax or accounting advice.',
  investment:
    'Investing and digital-asset activity involve risk, including possible loss of principal. Product, funding and transaction availability depend on applicable account, provider, infrastructure, eligibility and operating state.',
  business:
    'Business treasury, payments, receivables and related capabilities are subject to product availability, eligibility, supported infrastructure and operating requirements. Illustrative workflows do not imply that every capability or rail is currently available.',
  modeling:
    'Modeled, illustrative and proposed states are not executed outcomes. Modeling does not move capital.',
  availability:
    'Capabilities described on this website may depend on account eligibility, supported infrastructure and current product availability. A described workflow does not imply that every rail, asset, investment or business feature is available to every user.',
} as const;
