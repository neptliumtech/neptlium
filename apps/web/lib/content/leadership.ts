export const leadershipResponsibilities = [
  {
    title: 'Chief Executive Officer',
    focus:
      'Corporate strategy, institutional relationships, global expansion, strategic partnerships and commercial development.',
  },
  {
    title: 'Chief Financial Officer',
    focus: 'Corporate finance, capital management, financial strategy and treasury oversight.',
  },
  {
    title: 'Chief Technology Officer',
    focus:
      'Financial technology, platform infrastructure, engineering strategy, artificial intelligence, security and innovation.',
  },
  {
    title: 'Chief Legal Officer',
    focus: 'Corporate governance, legal strategy, regulatory affairs and institutional agreements.',
  },
] as const;

export const collaborationAreas = [
  'Institutional finance',
  'Global payments',
  'Financial infrastructure',
  'Investment strategy',
  'Enterprise technology',
  'International business development',
] as const;

type PublishedProfile = {
  readonly slug: string;
  readonly name: string;
  readonly title: string;
  readonly group: 'Leadership' | 'Strategic partners and advisors';
  readonly biography: readonly string[];
  readonly portrait?: { readonly src: string; readonly width: number; readonly height: number };
};

// Add entries only after the appointment or relationship, biography and any portrait are approved for publication.
export const publishedProfiles: readonly PublishedProfile[] = [];
