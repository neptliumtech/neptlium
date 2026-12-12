'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Field, FieldHint, Input, Label } from '@neptlium/ui';
import { onboardingPayloadSchema, type ProvisioningPayload } from '@neptlium/lib/validation';
import { OnboardingShell } from './components/OnboardingShell';
import { getOnboardingDraft, saveOnboardingDraft, submitProvisioning } from './actions';
import { onboardingSteps } from './wizard-steps';
import { safeInternalPath } from '../(auth)/auth-utils';
import { AuthNotice } from '../(auth)/components/AuthNotice';
import { EntryHeading } from '../(auth)/components/EntryHeading';

const ERROR_ID = 'onboarding-error';

type DraftData = Partial<ProvisioningPayload>;

function runtimeDefaults(): Pick<ProvisioningPayload, 'timezone' | 'language'> {
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    language: navigator.language || 'en',
  };
}

function accountDefaults(): Pick<ProvisioningPayload, 'investorType' | 'securityChoices'> {
  return {
    investorType: 'individual',
    securityChoices: [],
  };
}

export function OnboardingWizard({
  email,
  returnTo,
}: {
  readonly email: string;
  readonly returnTo: string;
}) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [data, setData] = useState<DraftData>(accountDefaults());
  const [draftState, setDraftState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [draftAttempt, setDraftAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [provisioning, setProvisioning] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getOnboardingDraft()
      .then((draft) => {
        if (cancelled) return;
        const restoredStep = Math.min(Math.max(draft.stepIndex, 0), onboardingSteps.length - 1);
        setData({ ...accountDefaults(), ...runtimeDefaults(), ...draft.data });
        setStepIndex(restoredStep);
        setDraftState('ready');
      })
      .catch(() => {
        if (!cancelled) setDraftState('unavailable');
      });
    return () => {
      cancelled = true;
    };
  }, [draftAttempt]);

  function update<K extends keyof ProvisioningPayload>(key: K, value: ProvisioningPayload[K]) {
    setData((current) => ({ ...current, [key]: value }));
  }

  async function persist(nextStep: number, nextData: DraftData = data) {
    const result = await saveOnboardingDraft({ data: nextData, stepIndex: nextStep });
    if (!result.ok) throw new Error(result.error);
    setStepIndex(nextStep);
  }

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!data.firstName?.trim() || !data.lastName?.trim() || !data.country?.trim()) {
      setError('Enter your legal first name, last name and country of residence.');
      return;
    }

    const normalized: DraftData = {
      ...accountDefaults(),
      ...data,
      region: data.country,
      organizationName: '',
      companyRole: '',
      website: '',
    };
    setData(normalized);
    setSaving(true);
    try {
      await persist(1, normalized);
    } catch {
      setError('Your progress could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function goBack() {
    setError(null);
    setSaving(true);
    try {
      await persist(0);
    } catch {
      setError('Your progress could not be saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!data.acceptedTerms) {
      setError('Accept the Terms of Service and Privacy Policy to finish setup.');
      return;
    }

    const completedData: DraftData = {
      ...accountDefaults(),
      ...runtimeDefaults(),
      ...data,
      investorType: 'individual',
      region: data.region?.trim() || data.country || '',
      organizationName: '',
      companyRole: '',
      website: '',
      securityChoices: data.securityChoices ?? [],
    };
    const parsed = onboardingPayloadSchema.safeParse(completedData);
    if (!parsed.success) {
      setError('Review the required information before finishing account setup.');
      return;
    }

    setProvisioning(true);
    try {
      const draftResult = await saveOnboardingDraft({ data: parsed.data, stepIndex: 1 });
      if (!draftResult.ok) {
        setError(draftResult.error);
        return;
      }
      const result = await submitProvisioning(parsed.data);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      router.replace(safeInternalPath(returnTo));
    } catch {
      setError('Account setup could not be completed. Check your connection and try again.');
    } finally {
      setProvisioning(false);
    }
  }

  if (draftState === 'unavailable') {
    return (
      <OnboardingShell>
        <EntryHeading title="We could not load your saved progress">
          Your details are safe to re-enter. Check your connection, then try again.
        </EntryHeading>
        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={() => {
            setDraftState('loading');
            setDraftAttempt((attempt) => attempt + 1);
          }}
        >
          Try again
        </Button>
      </OnboardingShell>
    );
  }

  if (draftState === 'loading') {
    return (
      <OnboardingShell step={1} totalSteps={2}>
        <div className="grid gap-4" role="status">
          <span className="sr-only">Preparing Neptlium Wealth…</span>
          <div className="h-7 w-56 max-w-full animate-pulse rounded-xs bg-surface-2" />
          <div className="h-4 w-full animate-pulse rounded-xs bg-surface-2" />
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div className="h-11 animate-pulse rounded-xs bg-surface-2" />
            <div className="h-11 animate-pulse rounded-xs bg-surface-2" />
          </div>
          <div className="h-11 animate-pulse rounded-xs bg-surface-2" />
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell step={stepIndex + 1} totalSteps={2}>
      <div aria-live="polite" className="sr-only">
        {provisioning ? 'Finishing Wealth setup.' : saving ? 'Saving your details.' : ''}
      </div>

      {stepIndex === 0 && (
        <form onSubmit={advance} className="wx-entry-form" aria-busy={saving}>
          <EntryHeading title="Set up Neptlium Wealth">
            {
              'Enter your legal name and country of residence. Organization details are not required for your personal account.'
            }
          </EntryHeading>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Legal first name"
              id="first-name"
              name="given-name"
              value={data.firstName ?? ''}
              onChange={(value) => update('firstName', value)}
              autoComplete="given-name"
              invalid={Boolean(error) && !data.firstName?.trim()}
            />
            <TextField
              label="Legal last name"
              id="last-name"
              name="family-name"
              value={data.lastName ?? ''}
              onChange={(value) => update('lastName', value)}
              autoComplete="family-name"
              invalid={Boolean(error) && !data.lastName?.trim()}
            />
          </div>
          <TextField
            label="Country of residence"
            id="country"
            name="country-name"
            value={data.country ?? ''}
            onChange={(value) => update('country', value)}
            autoComplete="country-name"
            list="capital-residence-countries"
            hint="Start typing to choose from the list."
            invalid={Boolean(error) && !data.country?.trim()}
          />
          <datalist id="capital-residence-countries">
            {countryOptions.map((country) => (
              <option key={country} value={country} />
            ))}
          </datalist>
          <ErrorMessage error={error} />
          <Button type="submit" size="lg" className="w-full" loading={saving}>
            {saving ? 'Saving…' : 'Continue'}
          </Button>
          <p className="wx-entry-aside">
            Signed in as <span className="text-text-primary">{email}</span>. You can review and
            update your account details after setup.
          </p>
        </form>
      )}

      {stepIndex === 1 && (
        <form onSubmit={finish} className="wx-entry-form" aria-busy={provisioning}>
          <EntryHeading title="Review your Wealth account">
            Check your details and accept the Terms of Service and Privacy Policy to finish setup.
          </EntryHeading>
          <dl className="wx-review">
            <ReviewRow
              label="Name"
              value={`${data.firstName ?? ''} ${data.lastName ?? ''}`.trim()}
            />
            <ReviewRow label="Residence" value={data.country ?? ''} />
            <ReviewRow label="Account" value="Neptlium Wealth · Individual" />
          </dl>
          <label className="wx-consent" htmlFor="accept-terms">
            <input
              id="accept-terms"
              type="checkbox"
              checked={data.acceptedTerms ?? false}
              aria-invalid={Boolean(error) && !data.acceptedTerms}
              aria-describedby={error ? ERROR_ID : undefined}
              onChange={(event) => update('acceptedTerms', event.target.checked as true)}
            />
            <span>
              I agree to the{' '}
              <Link className="wx-inline-link" href="/terms">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link className="wx-inline-link" href="/privacy">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <ErrorMessage error={error} />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              size="lg"
              onClick={goBack}
              disabled={provisioning || saving}
            >
              Back
            </Button>
            <Button
              type="submit"
              size="lg"
              loading={provisioning}
              className="w-full sm:w-auto sm:min-w-52"
            >
              Enter Neptlium Wealth
            </Button>
          </div>
        </form>
      )}
    </OnboardingShell>
  );
}

// ISO 3166-1 territories are suggestions, independent of product availability.
const countryCodes =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(
    ' ',
  );
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countryOptions = Array.from(
  new Set(countryCodes.map((code) => countryNames.of(code) ?? code)),
).sort();

function TextField({
  label,
  id,
  name,
  value,
  onChange,
  autoComplete,
  list,
  hint,
  invalid,
}: {
  readonly label: string;
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly autoComplete: string;
  readonly list?: string;
  readonly hint?: string;
  readonly invalid: boolean;
}) {
  const hintId = hint ? `${id}-hint` : null;
  return (
    <Field>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        list={list}
        aria-required="true"
        aria-invalid={invalid}
        aria-describedby={
          [hintId, invalid ? ERROR_ID : null].filter(Boolean).join(' ') || undefined
        }
      />
      {hint ? <FieldHint id={hintId ?? undefined}>{hint}</FieldHint> : null}
    </Field>
  );
}

function ErrorMessage({ error }: { readonly error: string | null }) {
  return error ? <AuthNotice id={ERROR_ID}>{error}</AuthNotice> : null;
}

function ReviewRow({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || 'Not provided'}</dd>
    </div>
  );
}
