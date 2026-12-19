import { supabaseServerHeaders } from './supabase-server-headers.js';
import {
  SANDBOX_NOTICE_VERSION,
  type SandboxOnrampConsentReceipt,
  type SandboxOnrampConsentStore,
} from './stripe-onramp-sandbox.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class SupabaseSandboxOnrampConsentStore implements SandboxOnrampConsentStore {
  constructor(
    private readonly url: string,
    private readonly secret: string,
    private readonly request = fetch,
  ) {}
  async find(owner: string, intent: string): Promise<SandboxOnrampConsentReceipt | null> {
    if (!UUID.test(owner) || !UUID.test(intent)) throw new Error('Invalid Onramp consent identity');
    const result = await this.request(
      new URL('/rest/v1/rpc/get_stripe_onramp_test_consent', this.url),
      {
        method: 'POST',
        headers: { ...supabaseServerHeaders(this.secret), 'content-type': 'application/json' },
        body: JSON.stringify({ p_owner: owner, p_intent: intent }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!result.ok) throw new Error('Onramp consent storage unavailable');
    const rows: unknown = await result.json();
    if (!Array.isArray(rows) || rows.length > 1) throw new Error('Invalid Onramp consent response');
    if (rows.length === 0) return null;
    const row = rows[0];
    if (
      !row ||
      row.owner_id !== owner ||
      row.funding_intent_id !== intent ||
      row.notice_version !== SANDBOX_NOTICE_VERSION ||
      row.revoked_at !== null ||
      typeof row.accepted_at !== 'string' ||
      !Number.isFinite(Date.parse(row.accepted_at)) ||
      Date.parse(row.accepted_at) > Date.now()
    )
      throw new Error('Invalid Onramp consent receipt');
    return {
      ownerId: owner,
      fundingIntentId: intent,
      environment: 'TEST',
      noticeVersion: SANDBOX_NOTICE_VERSION,
      acceptedAt: row.accepted_at,
      revokedAt: null,
      eligibility: 'verified',
    };
  }
}
