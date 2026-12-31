import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
test('candidate identity is opt-in across app shells', () => {
 assert.match(read('../lib/brand-identity.ts'), /NEXT_PUBLIC_NEPTLIUM_IDENTITY/);
 for (const p of ['../app/(auth)/components/AuthShell.tsx','../app/onboarding/components/OnboardingHeader.tsx','../components/navigation/ProductMobileNavigation.tsx','../app/dashboard/layout.tsx','../app/layout.tsx']) assert.match(read(p), /appIdentity/);
});

test('application metadata uses one brand and consistent candidate icon selection', () => {
 const layout = read('../app/layout.tsx');
 assert.match(layout, /title: 'Neptlium'/);
 assert.equal((layout.match(/appIdentity === 'sovereign-flow-candidate' \? '\/sovereign-flow-icon.svg'/g) ?? []).length, 2);
 assert.match(read('../public/sovereign-flow-icon.svg'), /<svg/);
});
