'use server';

import { requireUser } from '@/lib/auth';
import { getDocumentDownloadUrl } from '@/lib/api/client';

// The document signing endpoint issues links for at most one minute.
const MAX_DOWNLOAD_TTL_SECONDS = 60;

export type SignedDownloadResult =
  | { readonly ok: true; readonly url: string; readonly expiresIn: number }
  | { readonly ok: false; readonly error: string };

export async function getSignedDownloadUrlAction(
  documentId: string,
): Promise<SignedDownloadResult> {
  await requireUser();
  try {
    const result = await getDocumentDownloadUrl(documentId);
    const url = new URL(result.url);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !local) ||
      url.username ||
      url.password ||
      !Number.isSafeInteger(result.expires_in) ||
      result.expires_in <= 0 ||
      result.expires_in > MAX_DOWNLOAD_TTL_SECONDS
    ) {
      throw new Error('Invalid document download response');
    }
    return { ok: true, url: url.href, expiresIn: result.expires_in };
  } catch {
    return { ok: false, error: 'Unable to generate a download link. Please try again.' };
  }
}
