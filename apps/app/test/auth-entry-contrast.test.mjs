import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

const components = resolve(import.meta.dirname, '../app/(auth)/components');
const read = (name) => readFileSync(resolve(components, name), 'utf8');

test('sign-in and sign-up use theme tokens instead of fixed hex colours', () => {
  const form = read('SupabaseAuthForm.tsx');
  assert.doesNotMatch(form, /(?:text|bg|border)-\[#[0-9a-f]{3,8}\]/i, 'fixed hex colours fail contrast in one of the two themes');
  assert.doesNotMatch(form, /bg-accent-primary[^"]*text-black/, 'accent buttons must use the accent foreground token');
  assert.match(form, /bg-accent-primary[^"]*text-accent-primary-foreground/);
});

test('account entry legal links use readable muted text', () => {
  const footer = read('TrustFooter.tsx');
  assert.doesNotMatch(footer, /text-text-disabled/, 'disabled text is below 4.5:1 for active links');
  assert.match(footer, /text-text-muted/);
});
