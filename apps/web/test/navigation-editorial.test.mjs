import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import { NAVIGATION, FOOTER_NAVIGATION, COMMERCIAL_SOLUTIONS, PRIMARY_SOLUTIONS, PUBLIC_OFFERINGS, FOOTER_UTILITY_LINKS, ROUTE_POLICY } from '../lib/content/public-architecture.ts';

test('primary navigation is solutions-led, with three journeys and no unpublished Insights', () => {
  assert.deepEqual(NAVIGATION.map(({label}) => label), ['Solutions', 'Company']);
  assert.deepEqual(PRIMARY_SOLUTIONS.map(({href}) => href), ['/capital', '/treasury', '/institutional']);
  assert.equal(COMMERCIAL_SOLUTIONS.length, 7);
  assert.equal(ROUTE_POLICY['/insights'], 'public-supporting-noindex');
  assert.deepEqual(FOOTER_NAVIGATION.map(({label}) => label), ['Solutions', 'Capital', 'Treasury', 'Company', 'Resources']);
  assert.ok(FOOTER_UTILITY_LINKS.some(({href}) => href === '/infrastructure'));
  const technical = ['/infrastructure', '/platform', '/insights', 'https://pay.neptlium.com', 'https://docs.neptlium.com'];
  // Capability groups are disclosed inside the two primary menus; technical destinations stay in the footer.
  assert.ok(NAVIGATION.every(({links, groups}) => [...links, ...groups.flatMap((group) => group.links)].every(({href}) => !technical.includes(href))));
  assert.deepEqual(NAVIGATION[0].groups.map(({label}) => label), ['For individuals', 'For businesses']);
});

test('offering register classifies status, audience, conversion and disclosure with real routes', () => {
  assert.deepEqual(PUBLIC_OFFERINGS.filter(x => x.classification === 'product').map(x => x.href), ['/capital','/treasury']);
  const institutional = PUBLIC_OFFERINGS.find(x => x.classification === 'planned offering');
  assert.equal(institutional.availability, 'planned');
  assert.equal(institutional.conversion.href, '/contact');
  for (const offering of PUBLIC_OFFERINGS) {
    for (const field of ['label','classification','division','audience','availability','description','disclosure']) assert.ok(offering[field]);
    assert.ok(offering.conversion.label);
    for (const href of [offering.href, offering.conversion.href, offering.disclosure]) {
      if (href.startsWith('/')) assert.ok(existsSync(new URL(`../app${href}/page.tsx`, import.meta.url)), href);
      else assert.match(href, /^https:\/\/[a-z]+\.neptlium\.com/);
    }
  }
  const stories = readFileSync(new URL('../components/solution-stories.tsx', import.meta.url), 'utf8');
  assert.match(stories, /PUBLIC_OFFERINGS\.filter/);
  assert.match(stories, /Institutional · Planned/);
  assert.doesNotMatch(stories, /COMMERCIAL_SOLUTIONS\.map/);
});
