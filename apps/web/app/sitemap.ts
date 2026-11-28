import { publishedProfiles } from '@/lib/content/leadership';
import type { MetadataRoute } from 'next';
import { INDEXABLE_ROUTES } from '@/lib/content/public-architecture';

const highPriorityRoutes = new Set([
  '/',
  '/capital',
  '/treasury',
  '/platform',
  '/insights',
  '/security',
  '/company',
]);

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    ...INDEXABLE_ROUTES,
    ...publishedProfiles.map(({ slug }) => `/company/leadership/${slug}`),
  ];
  return routes.map((route) => ({
    url: `https://neptlium.com${route === '/' ? '' : route}`,
    changeFrequency: route === '/' || route === '/insights' ? 'weekly' : 'monthly',
    priority: route === '/' ? 1 : highPriorityRoutes.has(route) ? 0.85 : 0.65,
  }));
}
