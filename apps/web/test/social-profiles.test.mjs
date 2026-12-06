import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FOOTER_SOCIAL_LINKS, SOCIAL_PROFILES } from '../lib/content/site.ts';

test('the six owner-provided profiles share one authority across footer and metadata', () => {
  assert.deepEqual(SOCIAL_PROFILES.map(({ label, href }) => [label, href]), [
    ['Bluesky', 'https://bsky.app/profile/neptlium.bsky.social'],
    ['X', 'https://x.com/Neptlium'],
    ['YouTube', 'https://youtube.com/@neptlium'],
    ['TikTok', 'https://www.tiktok.com/@neptlium'],
    ['Substack', 'https://substack.com/@neptlium'],
    ['Facebook', 'https://www.facebook.com/share/1GVZB19pTu/'],
  ]);
  assert.deepEqual(FOOTER_SOCIAL_LINKS, [
    ...SOCIAL_PROFILES,
    { label: 'GitHub', icon: 'github', href: 'https://github.com/neptliumtech/neptlium' },
  ]);
  assert.equal(new Set(FOOTER_SOCIAL_LINKS.map(({ icon }) => icon)).size, 7);
  const footer = readFileSync(new URL('../components/site-footer.tsx', import.meta.url), 'utf8');
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  assert.match(footer, /aria-label="Social media"/);
  assert.match(footer, /FOOTER_SOCIAL_LINKS\.map/);
  assert.match(footer, /<SocialIcon name=\{icon\}/);
  assert.match(footer, /aria-label=\{label\}/);
  assert.match(layout, /sameAs: SOCIAL_PROFILES\.map/);
});
