import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CAPITAL_CAPABILITIES, TREASURY_CAPABILITIES } from '../lib/content/public-architecture.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('all seven public capabilities have distinct editorial art and canonical destinations', () => {
  const discovery = read('components/capability-discovery.tsx');
  const { assets } = JSON.parse(read('assets/sovereign-editorial/manifest.json'));
  const art = [...discovery.matchAll(/'(\/[\w/-]+)': '([\w-]+)'/g)];
  assert.equal(art.length, 7);
  assert.equal(new Set(art.map(match => match[2])).size, 7);
  for (const link of [...CAPITAL_CAPABILITIES, ...TREASURY_CAPABILITIES]) {
    const match = art.find(match => match[1] === link.href);
    assert.ok(match, link.href);
    assert.ok(assets.some(asset => asset.id === match[2]), match[2]);
  }
  assert.match(read('app/page.tsx'), /<CapabilityDiscovery audience="capital"/);
  assert.match(read('app/page.tsx'), /<CapabilityDiscovery audience="treasury"/);
});

test('solution journeys include questions, availability and audience-specific next steps', () => {
  const journey = read('components/financial-journey.tsx');
  for (const id of ['journey-title', 'journey-objectives', 'journey-steps', 'journey-questions', 'journey-availability', 'journey-close']) assert.match(journey, new RegExp(id));
  const capital = read('app/capital/page.tsx');
  assert.match(capital, /SITE.personalSignUpUrl/);
  assert.match(capital, /SITE.personalSignInUrl/);
  const treasury = read('app/treasury/page.tsx');
  assert.match(treasury, /\/contact#treasury/);
  assert.match(treasury, /SITE.businessAppUrl/);
  assert.doesNotMatch(treasury, /personalSignUpUrl/);
  const institutional = read('app/institutional/page.tsx');
  assert.match(institutional, /planned, not a currently available institutional service/);
  assert.match(institutional, /\/contact#institutional/);
  assert.doesNotMatch(institutional, /personalSignUpUrl|businessAppUrl/);
});

test('contact exposes explicit audience and corporate inquiry topics without claiming delivery', () => {
  const contact = read('app/contact/page.tsx');
  for (const id of ['capital', 'treasury', 'institutional', 'support', 'partnerships', 'media']) assert.match(contact, new RegExp(`id: '${id}'`));
  assert.match(contact, /opening a draft does not deliver an inquiry/);
  assert.match(contact, /mailto:/);
  assert.match(contact, /passwords, private keys, recovery material/);
  assert.doesNotMatch(contact, /<form|fetch\(/);
});

test('educational guides are available while unpublished research remains honestly classified', () => {
  const learn = read('app/learn/page.tsx');
  for (const id of ['investing', 'portfolio', 'business-finances']) assert.match(learn, new RegExp(`id: '${id}'`));
  assert.match(learn, /educational and do not establish eligibility or financial advice/);
  assert.match(read('app/research/page.tsx'), /index: false/);
  assert.match(read('app/insights/page.tsx'), /index: false/);
});
