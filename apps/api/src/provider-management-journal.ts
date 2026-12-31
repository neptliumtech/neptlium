import { supabaseServerHeaders } from './supabase-server-headers.js';
import type { Claim, WriteJournal } from './provider-management-write.js';

const origins = {
  development: 'https://ntbaoylcrwkowqqvzkno.supabase.co',
  production: 'https://udghxwlhztwxvkjaefjh.supabase.co',
} as const;

/** No approval authority or automatic retry. Unmounted until reviewed database rollout. */
export class SupabaseWriteJournal implements WriteJournal {
  constructor(
    private readonly environment: Claim['environment'],
    private readonly key: string,
    private readonly request: typeof fetch = fetch,
  ) {
    if (!Object.hasOwn(origins, environment) || !key?.trim())
      throw new Error('Invalid journal configuration');
  }

  private async record(input: Claim, outcome: 'claimed' | 'succeeded' | 'uncertain') {
    if (input.environment !== this.environment) throw new Error('Journal environment mismatch');
    try {
      const response = await this.request(
        origins[this.environment] + '/rest/v1/rpc/provider_management_record',
        {
          method: 'POST',
          headers: { ...supabaseServerHeaders(this.key), 'content-type': 'application/json' },
          body: JSON.stringify({
            p_request: input.requestId,
            p_environment: input.environment,
            p_subject: input.subject,
            p_operation: input.operation,
            p_digest: input.payloadDigest,
            p_fence: input.fence,
            p_outcome: outcome,
          }),
          redirect: 'error',
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        },
      );
      if (response.status === 200) {
        const accepted: unknown = await response.json();
        if (typeof accepted === 'boolean') return accepted;
      }
    } catch {
      // The transaction may have committed. Never echo request credentials or retry.
    }
    throw new Error('Journal confirmation unavailable; reconcile before retry');
  }

  claim(input: Claim) {
    return this.record(input, 'claimed');
  }

  async finish(input: Claim, outcome: 'succeeded' | 'uncertain') {
    if (!(await this.record(input, outcome))) throw new Error('Journal fence rejected');
  }
}
