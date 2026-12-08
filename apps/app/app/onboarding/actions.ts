'use server';

import capitalEnrollment from '@neptlium/config/capital-enrollment';
import { onboardingPayloadSchema, type ProvisioningPayload } from '@neptlium/lib/validation';
import { requireUser } from '@/lib/auth';
import {
  completeAccountOnboarding,
  getOnboardingDraftApi,
  saveOnboardingDraftApi,
} from '@/lib/api/client';

export interface OnboardingDraft {
  readonly data: Partial<ProvisioningPayload>;
  readonly stepIndex: number;
}

export type ProvisioningResult =
  { readonly ok: true } | { readonly ok: false; readonly error: string };

function unavailable(message: string): ProvisioningResult {
  return { ok: false, error: message };
}

export async function getOnboardingDraft(): Promise<OnboardingDraft> {
  await requireUser();
  const draft = await getOnboardingDraftApi();
  const parsed = onboardingPayloadSchema.partial().safeParse(draft.data);
  if (!parsed.success) throw new Error('Saved setup progress could not be read.');
  return {
    data: parsed.data as Partial<ProvisioningPayload>,
    stepIndex: Math.min(Math.max(draft.stepIndex, 0), 7),
  };
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<ProvisioningResult> {
  await requireUser();
  if (!capitalEnrollment.open) return unavailable(capitalEnrollment.message);
  const parsed = onboardingPayloadSchema.partial().safeParse(draft.data);
  if (!parsed.success || draft.stepIndex < 0 || draft.stepIndex > 7) return unavailable('Your progress could not be saved.');

  try {
    await saveOnboardingDraftApi({
      data: parsed.data as Record<string, unknown>,
      stepIndex: draft.stepIndex,
    });
    return { ok: true };
  } catch {
    return unavailable('Your progress could not be saved. Check your connection and try again.');
  }
}

export async function submitProvisioning(input: ProvisioningPayload): Promise<ProvisioningResult> {
  await requireUser();
  if (!capitalEnrollment.open) return unavailable(capitalEnrollment.message);
  const parsed = onboardingPayloadSchema.safeParse(input);
  if (!parsed.success) return unavailable('Review the required information and try again.');
  try {
    await completeAccountOnboarding(parsed.data);
    return { ok: true };
  } catch {
    return unavailable('Unable to finalize account setup. Please try again.');
  }
}
