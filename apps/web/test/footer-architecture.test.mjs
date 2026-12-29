import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { NAVIGATION, FOOTER_UTILITY_LINKS } from '../lib/content/public-architecture.ts';

const footer = readFileSync(new URL('../components/site-footer.tsx', import.meta.url), 'utf8');

test('footer is the canonical product and trust directory', () => {
  assert.match(footer, /Capital, intelligently managed/);
  assert.match(footer, /NAVIGATION\.map/);
  assert.match(footer, /FOOTER_UTILITY_LINKS\.map/);
  assert.deepEqual(NAVIGATION.find(({label}) => label === 'Solutions').groups[0].links.map(({href}) => href), ['/capital', '/treasury', '/institutional']);
  assert.deepEqual(FOOTER_UTILITY_LINKS.map(({href}) => href), ['/platform', '/infrastructure', 'https://docs.neptlium.com', 'https://pay.neptlium.com']);
  for (const label of ['Privacy','Terms','Risk disclosure','Accessibility','Cookies']) assert.match(footer, new RegExp(label));
  assert.match(footer, /SITE\.statusUrl/);
});

test('footer does not fabricate operational status', () => {
  assert.doesNotMatch(footer, /Systems operational|All systems operational/i);
});
