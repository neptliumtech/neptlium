import type { Metadata } from 'next';
import type { LegalDoc } from './content/legal.ts';
import { SITE } from './content/site.ts';

type PageMetadataInput = {
  title: string;
  description: string;
  path: `/${string}` | '/';
  index?: boolean;
};

export function createPageMetadata({
  title,
  description,
  path,
  index = true,
}: PageMetadataInput): Metadata {
  const url = new URL(path, SITE.url).toString();

  return {
    // A branded title is complete: do not append the root layout suffix again.
    title: /\bNeptlium\b/i.test(title) ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: { index, follow: index },
    openGraph: {
      type: 'website',
      siteName: SITE.name,
      title,
      description,
      url,
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: SITE.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: ['/opengraph-image'],
    },
  };
}

/** Draft legal documents stay out of search indexes until approved. */
export function legalMetadata(doc: LegalDoc): Metadata {
  return createPageMetadata({
    title: doc.title,
    description: doc.intro,
    path: doc.path,
    index: doc.status !== 'draft',
  });
}
