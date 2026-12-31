import { ApiError } from './errors.js';
import { supabaseServerHeaders } from './supabase-server-headers.js';

const fields = {
  legalName: 160,
  businessType: 64,
  registrationNumber: 96,
  jurisdiction: 2,
  addressLine: 200,
  city: 100,
  postalCode: 24,
  activities: 1200,
  controlRole: 200,
} as const;

type BusinessSetupData = Partial<Record<keyof typeof fields, string>>;

interface BusinessSetupDraft {
  readonly revision: number;
  readonly data: BusinessSetupData;
}

export interface BusinessSetupRepository {
  get(applicantId: string): Promise<BusinessSetupDraft>;
  save(applicantId: string, draft: BusinessSetupDraft): Promise<BusinessSetupDraft>;
}

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function parseBusinessSetupDraft(input: unknown): BusinessSetupDraft {
  if (!object(input) || typeof input.revision !== 'number' || !object(input.data))
    throw new ApiError(
      422,
      'validation_failed',
      'Business setup requires a draft revision and details',
    );
  const { revision } = input;
  if (!Number.isInteger(revision) || revision < 0 || revision > 2_147_483_647)
    throw new ApiError(422, 'validation_failed', 'Invalid draft revision');

  const data: BusinessSetupData = {};
  for (const [field, value] of Object.entries(input.data)) {
    const key = field as keyof typeof fields;
    if (
      !Object.hasOwn(fields, key) ||
      typeof value !== 'string' ||
      value.length > fields[key] ||
      value.includes('\0') ||
      /[\uD800-\uDFFF]/u.test(value)
    )
      throw new ApiError(422, 'validation_failed', 'One or more business details are invalid');
    data[key] = value.trim();
  }
  if (data.jurisdiction && !/^[A-Z]{2}$/.test(data.jurisdiction))
    throw new ApiError(422, 'validation_failed', 'Use a two-letter operating country code');
  return { revision, data };
}

export class SupabaseBusinessSetupRepository implements BusinessSetupRepository {
  constructor(
    private readonly url: string,
    private readonly serviceRoleKey: string,
    private readonly request: typeof fetch = fetch,
  ) {}

  private async rows(
    query: URLSearchParams,
    init: RequestInit = {},
  ): Promise<BusinessSetupDraft[]> {
    const headers = new Headers(init.headers);
    for (const [name, value] of Object.entries(supabaseServerHeaders(this.serviceRoleKey))) {
      headers.set(name, value);
    }
    headers.set('content-type', 'application/json');
    try {
      const response = await this.request(`${this.url}/rest/v1/business_setup_drafts?${query}`, {
        ...init,
        headers,
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) {
        const rows: unknown = await response.json();
        if (Array.isArray(rows) && rows.length <= 1) {
          return rows.map((row) => {
            const parsed = parseBusinessSetupDraft(row);
            if (parsed.revision === 0) throw new Error('Stored draft revision is invalid');
            return parsed;
          });
        }
      }
    } catch {
      // Normalize transport and storage errors before returning a customer response.
    }
    throw new ApiError(503, 'data_unavailable', 'Business setup could not be loaded or saved');
  }

  async get(applicantId: string): Promise<BusinessSetupDraft> {
    const query = new URLSearchParams({
      applicant_id: `eq.${applicantId}`,
      select: 'revision,data',
    });
    const rows = await this.rows(query);
    return rows[0] ?? { revision: 0, data: {} };
  }

  async save(applicantId: string, draft: BusinessSetupDraft): Promise<BusinessSetupDraft> {
    if (draft.revision === 2_147_483_647)
      throw new ApiError(
        409,
        'stale_business_setup_revision',
        'Business setup revision limit reached',
      );
    const query = new URLSearchParams({ select: 'revision,data' });
    const body = {
      data: draft.data,
      revision: draft.revision + 1,
      updated_at: new Date().toISOString(),
    };
    let rows: BusinessSetupDraft[];
    if (draft.revision === 0) {
      query.set('on_conflict', 'applicant_id');
      rows = await this.rows(query, {
        method: 'POST',
        headers: { prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({ ...body, applicant_id: applicantId }),
      });
    } else {
      query.set('applicant_id', `eq.${applicantId}`);
      query.set('revision', `eq.${draft.revision}`);
      rows = await this.rows(query, {
        method: 'PATCH',
        headers: { prefer: 'return=representation' },
        body: JSON.stringify(body),
      });
    }
    const saved = rows[0];
    if (!saved)
      throw new ApiError(
        409,
        'stale_business_setup_revision',
        'Business setup was updated in another session',
      );
    return saved;
  }
}
