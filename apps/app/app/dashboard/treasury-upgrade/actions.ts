'use server';

import { redirect } from 'next/navigation';
import { ApiClientError, apiRequest } from '@/lib/api/client';
import { businessFields, businessSetupPath } from './fields';

export interface SaveBusinessSetupResult {
  readonly revision?: number;
  readonly message?: string;
  readonly error?: string;
  readonly conflict?: boolean;
}

export async function saveBusinessSetup(
  previous: SaveBusinessSetupResult,
  form: FormData,
): Promise<SaveBusinessSetupResult> {
  const revision = Number(form.get('revision'));
  const review = form.get('next') === 'review';
  const data = Object.fromEntries(
    businessFields.map(({ key }) => {
      const value = String(form.get(key) ?? '').trim();
      return [key, key === 'jurisdiction' ? value.toUpperCase() : value];
    }),
  );
  if (review && businessFields.some(({ key }) => key !== 'postalCode' && !data[key])) {
    return {
      revision: previous.revision ?? revision,
      error: 'Complete all required details before review.',
    };
  }
  let saved: { revision: number };
  try {
    saved = await apiRequest<{ revision: number }>('/v1/account/business-setup', {
      method: 'PUT',
      body: JSON.stringify({ revision, data }),
    });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 409) {
      return {
        revision,
        conflict: true,
        error: 'A newer draft exists. Reload it before saving again.',
      };
    }
    const message =
      error instanceof ApiClientError && error.status === 422
        ? error.message
        : 'Your progress could not be saved. Try again.';
    return { revision, error: message };
  }
  if (review) redirect(`${businessSetupPath}?review=1`);
  return { revision: saved.revision, message: 'Progress saved.' };
}
