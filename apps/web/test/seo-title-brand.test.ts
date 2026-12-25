import assert from 'node:assert/strict';
import test from 'node:test';
import { createPageMetadata } from '../lib/seo.ts';

const description = 'An informational page.';
const cases = [
  'Allocation — Neptlium',
  'Security: Access, Permissions and Financial Records | Neptlium',
  'Neptlium Capital — Personal investing and wealth',
  'About Neptlium',
];

test('already branded page titles bypass the parent title suffix', () => {
  for (const title of cases) {
    const metadata = createPageMetadata({ title, description, path: '/capital' });
    assert.deepEqual(metadata.title, { absolute: title });
    assert.equal(metadata.openGraph?.title, title);
    assert.equal(metadata.twitter?.title, title);
  }
});

test('unbranded page titles retain the parent title template and route policy', () => {
  const metadata = createPageMetadata({
    title: 'Payments',
    description,
    path: '/payments',
    index: false,
  });
  assert.equal(metadata.title, 'Payments');
  assert.deepEqual(metadata.alternates, { canonical: '/payments' });
  assert.deepEqual(metadata.robots, { index: false, follow: false });
  assert.equal(metadata.openGraph?.title, 'Payments');
  assert.equal(metadata.twitter?.title, 'Payments');
});

test('matching is case-insensitive and respects brand word boundaries', () => {
  assert.deepEqual(
    createPageMetadata({ title: 'About NEPTLIUM', description, path: '/company' }).title,
    { absolute: 'About NEPTLIUM' },
  );
  assert.equal(
    createPageMetadata({ title: 'Neptliumology', description, path: '/learn' }).title,
    'Neptliumology',
  );
});
