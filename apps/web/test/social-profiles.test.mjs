import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SOCIAL_PROFILES } from '../lib/content/site.ts';

test('the five owner-provided profiles share one authority across footer and metadata', () => {
  assert.deepEqual(SOCIAL_PROFILES.map(({ label, href }) => [label, href]), [
    ['Bluesky', 'https://bsky.app/profile/neptlium.bsky.social'],
    ['X', 'https://x.com/Neptlium'],
    ['YouTube', 'https://youtube.com/@neptlium?si=fJ7q0r18UCoxjJth'],
    ['TikTok', 'https://www.tiktok.com/@neptlium?_r=1&_t=ZS-98quVuRhCNt'],
    ['Substack', 'https://substack.com/@neptlium?utm_source=share&utm_medium=android&r=9hpcv5'],
  ]);
  const footer = readFileSync(new URL('../components/site-footer.tsx', import.meta.url), 'utf8');
  const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
  assert.match(footer, /aria-label="Social media"/);
  assert.match(footer, /SOCIAL_PROFILES\.map/);
  assert.match(layout, /sameAs: SOCIAL_PROFILES\.map/);
});
