import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('public payment intent uses an opaque token route and exposes no fake execution action', () => {
  const page = read('app/i/[publicToken]/page.tsx');
  assert.match(page, /publicToken/);
  assert.match(page, /Payment execution unavailable/);
  assert.doesNotMatch(page, /<button|Connect wallet|Pay now|mark.*paid|service_role|private_key|circle\.com|alchemy\.com/i);
});

test('public Pay application contains no authenticated treasury management surface', () => {
  const entry = read('app/page.tsx');
  assert.match(entry, /Payment link required/);
  assert.match(entry, /No payment details are available without a secure link/);
  assert.doesNotMatch(entry, /Approvals|Policies|Audit Log|Treasury dashboard/i);
});

test('missing payment link provides safe recovery without financial execution or privileged navigation', () => {
  const entry = read('app/page.tsx');
  const css = read('app/global.css');
  assert.match(entry, /ask the sender to resend the secure link/);
  assert.deepEqual([...entry.matchAll(/href="([^"]+)"/g)].map((match) => match[1]), ['https://www.neptlium.com/']);
  assert.match(entry, /referrerPolicy="no-referrer"/);
  assert.doesNotMatch(entry, /<button|<form|<input|Pay now|Connect wallet|service_role|private_key/i);
  assert.match(css, /\.pay-recovery-link\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /\.pay-recovery-link:focus-visible\s*\{[^}]*--color-border-focus/);
});
