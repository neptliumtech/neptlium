import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import { NAVIGATION, FOOTER_NAVIGATION, COMMERCIAL_SOLUTIONS, PRIMARY_SOLUTIONS, PUBLIC_OFFERINGS, FOOTER_UTILITY_LINKS, ROUTE_POLICY } from '../lib/content/public-architecture.ts';

test('primary navigation is a corporate Products, Solutions, Resources and Company hierarchy without unpublished Insights', () => {
  assert.deepEqual(NAVIGATION.map(({label}) => label), ['Products', 'Solutions', 'Resources', 'Company']);
  assert.deepEqual(NAVIGATION.map(({href}) => href), ['/products', '/solutions', '/learn', '/company']);
  assert.deepEqual(PRIMARY_SOLUTIONS.map(({href}) => href), ['/capital', '/treasury', '/institutional']);
  assert.equal(COMMERCIAL_SOLUTIONS.length, 7);
  assert.equal(ROUTE_POLICY['/insights'], 'public-supporting-noindex');
  assert.deepEqual(FOOTER_NAVIGATION.map(({label}) => label), ['Products', 'Solutions', 'Resources', 'Company']);
  assert.ok(FOOTER_UTILITY_LINKS.some(({href}) => href === '/infrastructure'));
  const links = NAVIGATION.flatMap(({groups}) => groups.flatMap((group) => group.links));
  // Unpublished or internal destinations never become primary menu entries.
  for (const hidden of ['/insights', '/platform', '/personal', '/business']) assert.ok(links.every(({href}) => href !== hidden), hidden);
  assert.ok(NAVIGATION.every(({description, groups}) => description && groups.length >= 2));
  assert.ok(links.every(({label, description}) => label && description));
  assert.deepEqual(NAVIGATION[0].groups.map(({label}) => label), ['For individuals', 'For organizations', 'Infrastructure']);
  // Planned offerings keep their qualifier wherever they are named in navigation.
  assert.ok(links.filter(({href}) => href === '/institutional').every(({label}) => /Planned/.test(label)));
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
