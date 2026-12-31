import { ROUTE_POLICY } from '../lib/content/public-architecture';
import { publishedProfiles } from '../lib/content/leadership';

// Derive coverage from the public route authority, not a hand-maintained sample.
// Published leadership entries are also represented in the sitemap.
export const releaseRoutes = [
  ...Object.entries(ROUTE_POLICY)
    .filter(([, classification]) =>
      classification === 'canonical-indexable' || classification === 'public-supporting-noindex',
    )
    .map(([route]) => route),
  ...publishedProfiles.map(({ slug }) => `/company/leadership/${slug}`),
];
