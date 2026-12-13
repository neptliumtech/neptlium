import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const ordinaryCustomerSurfaces = [
  'app/(auth)/components/AuthShell.tsx',
  'app/(auth)/components/EntryFrame.tsx',
  'app/(auth)/components/SupabaseAuthForm.tsx',
  'app/(auth)/components/PasswordRecoveryForms.tsx',
  'app/auth/sign-in/page.tsx',
  'app/auth/sign-up/page.tsx',
  'app/onboarding/OnboardingWizard.tsx',
  'app/onboarding/components/OnboardingShell.tsx',
  'app/dashboard/layout.tsx',
  'app/dashboard/page.tsx',
  'app/dashboard/documents/page.tsx',
  'app/dashboard/transactions/page.tsx',
  'app/dashboard/administration/page.tsx',
  'app/dashboard/capital-account/page.tsx',
  'app/dashboard/capital-account/CapitalAccountView.tsx',
  'app/dashboard/treasury/TreasuryView.tsx',
  'components/product/ProductState.tsx',
];

const forbiddenOrdinaryCopy = [
  /will appear here/i,
  /tools will appear here/i,
  /the backend/i,
  /api\.neptlium\.com/i,
  /governed activity APIs/i,
  /canonical and governed where available/i,
  /current operating context/i,
  /capability exposed/i,
  /source of truth · neptlium canonical ledger/i,
];

test('sign up is personal-first and carries the canonical Neptlium identity', () => {
  const signUp = read('app/auth/sign-up/page.tsx');
  const authForm = read('app/(auth)/components/SupabaseAuthForm.tsx');
  const authShell = read('app/(auth)/components/AuthShell.tsx');
  const entryFrame = read('app/(auth)/components/EntryFrame.tsx');

  assert.match(signUp, /<SupabaseAuthForm\s+mode="sign-up"/);
  assert.match(authForm, /Create your Neptlium account with email and password/);
  assert.match(authForm, /supabase\.auth\.signUp/);
  assert.doesNotMatch(
    signUp + authForm,
    /organization name|company website|company role|upload.*logo/i,
  );
  assert.doesNotMatch(signUp + authForm, /capital operating environment|Create access/);
  assert.match(entryFrame, /tone="teal"/);
  assert.match(entryFrame, /Wealth/);
  assert.doesNotMatch(
    authShell + entryFrame,
    /Operating environment|Secure operating access|governed environment|capital intelligence/i,
  );
});

test('onboarding is a two-step personal account flow without organization-first fields', () => {
  const wizard = read('app/onboarding/OnboardingWizard.tsx');
  const steps = read('app/onboarding/wizard-steps.ts');
  assert.match(wizard, /investorType: 'individual'/);
  assert.match(wizard, /totalSteps=\{2\}/);
  assert.match(wizard, /Organization details are not required for your personal account/);
  assert.match(wizard, /organizationName: ''/);
  assert.match(wizard, /companyRole: ''/);
  assert.match(wizard, /website: ''/);
  assert.doesNotMatch(
    wizard,
    /label="Organization name"|label="Company website"|label="Company role"|upload.*logo/i,
  );
  assert.doesNotMatch(wizard, /Account type|Family office|Investment firm|Treasury team/);
  assert.match(steps, /details/);
  assert.match(steps, /review/);
  assert.doesNotMatch(steps, /account-type|organization/);
});

test('authenticated shell is quiet and brand-linked rather than tenant-console styled', () => {
  const layout = read('app/dashboard/layout.tsx');
  const styles = read('app/global.css');
  assert.match(layout, /brandTone="teal"/);
  assert.match(layout, /brandDescriptor="Personal investing"/);
  assert.doesNotMatch(
    layout,
    /Current operating context|Canonical and governed where available|Capital state/,
  );
  assert.match(styles, /@neptlium\/ui\/styles\/tokens\.css/);
  assert.match(styles, /var\(--color-brand\)/);
});

test('product-state messages use explicit source copy rather than regex rewriting', () => {
  const states = read('components/product/ProductState.tsx');
  assert.match(states, /const body = children \?\? descriptions\[state\]/);
  assert.doesNotMatch(states, /implementationLanguage|\.test\(children\)/);
});

test('ordinary customer surfaces reject build-stage and internal implementation vocabulary', () => {
  for (const path of ordinaryCustomerSurfaces) {
    const source = read(path);
    for (const phrase of forbiddenOrdinaryCopy) {
      assert.doesNotMatch(
        source,
        phrase,
        `${path} contains prohibited ordinary customer copy: ${phrase}`,
      );
    }
  }
});

test('capital account and treasury zero/error states read as finished product states', () => {
  const capital = read('app/dashboard/capital-account/CapitalAccountView.tsx');
  const treasury = read('app/dashboard/treasury/TreasuryView.tsx');
  assert.match(capital, /No capital positions yet/);
  assert.match(capital, /No destinations saved/);
  assert.match(capital, /No capital context yet/);
  assert.doesNotMatch(
    capital,
    /Canonical ledger balances|No customer funding capability|frontend review|apps\/app does not have an API mutation/,
  );
  assert.match(treasury, /No capital positions yet/);
  assert.match(treasury, /No transfers yet/);
  assert.match(treasury, /No destinations saved/);
  assert.doesNotMatch(
    treasury,
    /canonical liquidity|governed funding rail|canonical lifecycle events|provider aggregate/i,
  );
});
