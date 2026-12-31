import { supabaseServerHeaders } from './supabase-server-headers.js';
import { ApiError } from './errors.js';

type Fetch = typeof fetch;
export type TreasuryDestinationRow = Record<string, unknown>;

export interface TreasuryDestinationRepository {
  list(environment: string): Promise<TreasuryDestinationRow[]>;
  get(id: string, environment?: string): Promise<TreasuryDestinationRow>;
  getChallenge(id: string, destinationId?: string): Promise<TreasuryDestinationRow>;
  create(input: Record<string, unknown>): Promise<TreasuryDestinationRow>;
  issueChallenge(input: Record<string, unknown>): Promise<TreasuryDestinationRow>;
  verify(input: Record<string, unknown>): Promise<TreasuryDestinationRow>;
  recordVerificationFailure(input: Record<string, unknown>): Promise<TreasuryDestinationRow>;
  transition(input: Record<string, unknown>): Promise<TreasuryDestinationRow>;
}

export class DisabledTreasuryDestinationRepository implements TreasuryDestinationRepository {
  private unavailable(): never {
    throw new ApiError(
      503,
      'treasury_destination_storage_unavailable',
      'Treasury destination control-plane storage is unavailable',
    );
  }
  async list(): Promise<TreasuryDestinationRow[]> {
    return this.unavailable();
  }
  async get(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async getChallenge(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async create(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async issueChallenge(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async verify(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async recordVerificationFailure(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
  async transition(): Promise<TreasuryDestinationRow> {
    return this.unavailable();
  }
}

export class SupabaseTreasuryDestinationRepository implements TreasuryDestinationRepository {
  constructor(
    private readonly url: string,
    private readonly serviceRoleKey: string,
    private readonly request: Fetch = fetch,
  ) {}
  private async rest(path: string, init: RequestInit = {}) {
    return this.request(`${this.url}/rest/v1/${path}`, {
      ...init,
      headers: {
        ...supabaseServerHeaders(this.serviceRoleKey),
        'content-type': 'application/json',
        ...init.headers,
      },
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
    });
  }
  private async rows(path: string) {
    const response = await this.rest(path);
    if (!response.ok)
      throw new ApiError(
        503,
        'treasury_destination_storage_unavailable',
        'Treasury destination storage is unavailable',
      );
    return (await response.json()) as TreasuryDestinationRow[];
  }
  private async rpc(name: string, input: Record<string, unknown>) {
    const { __accessToken, ...body } = input;
    if (typeof __accessToken !== 'string' || !__accessToken)
      throw new ApiError(401, 'authentication_required', 'Treasury command identity is required');
    // Keep the server capability separate from the JWT used for auth.uid() and MFA.
    const staged = await this.rest('rpc/stage_treasury_command', {
      method: 'POST',
      body: JSON.stringify({ p_operation: name, p_arguments: body }),
    });
    const ticket: unknown = staged.ok ? await staged.json() : null;
    if (typeof ticket !== 'string' || !ticket)
      throw new ApiError(
        503,
        'treasury_destination_storage_unavailable',
        'Treasury command could not be staged',
      );
    const response = await this.rest('rpc/execute_treasury_command', {
      method: 'POST',
      headers: { authorization: `Bearer ${__accessToken}` },
      body: JSON.stringify({ p_ticket: ticket }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      if (detail.includes('treasury_challenge_not_applicable'))
        throw new ApiError(409, 'treasury_challenge_not_applicable', 'Destination is not awaiting ownership verification');
      if (detail.includes('treasury_challenge_expired'))
        throw new ApiError(410, 'treasury_challenge_expired', 'Ownership challenge has expired');
      if (detail.includes('treasury_challenge_consumed'))
        throw new ApiError(
          409,
          'treasury_challenge_consumed',
          'Ownership challenge has already been consumed',
        );
      if (detail.includes('treasury_challenge_attempts_exceeded'))
        throw new ApiError(
          429,
          'treasury_challenge_attempts_exceeded',
          'Ownership challenge verification attempts are exhausted',
        );
      if (detail.includes('treasury_challenge_reissue_required'))
        throw new ApiError(
          409,
          'treasury_challenge_reissue_required',
          'Wait for any outstanding challenge to expire, then request a new challenge with a fresh idempotency key.',
        );
      if (detail.includes('treasury_legacy_verification_committed'))
        throw new ApiError(
          409,
          'treasury_legacy_verification_committed',
          'A historical verification was recorded. Retrieve the destination and review its audit history before proceeding.',
        );
      if (response.status === 409 || /idempotency/i.test(detail))
        throw new ApiError(
          409,
          'idempotency_conflict',
          'Idempotency key was used with a conflicting treasury request',
        );
      throw new ApiError(
        503,
        'treasury_destination_storage_unavailable',
        'Treasury destination operation could not be completed',
      );
    }
    const result = (await response.json()) as TreasuryDestinationRow | TreasuryDestinationRow[];
    return Array.isArray(result) ? result[0]! : result;
  }
  async list(environment: string) {
    return this.rows(
      `treasury_destinations?environment=eq.${encodeURIComponent(environment)}&select=*&order=created_at.desc`,
    );
  }
  async get(id: string, environment?: string) {
    const row = (
      await this.rows(`treasury_destinations?id=eq.${encodeURIComponent(id)}${environment ? `&environment=eq.${encodeURIComponent(environment)}` : ''}&select=*&limit=1`)
    )[0];
    if (!row)
      throw new ApiError(
        404,
        'treasury_destination_not_found',
        'Treasury destination was not found',
      );
    return row;
  }
  async getChallenge(id: string, destinationId?: string) {
    const row = (
      await this.rows(
        `treasury_destination_challenges?id=eq.${encodeURIComponent(id)}${destinationId ? `&treasury_destination_id=eq.${encodeURIComponent(destinationId)}` : ''}&select=*&limit=1`,
      )
    )[0];
    if (!row)
      throw new ApiError(404, 'treasury_challenge_not_found', 'Ownership challenge was not found');
    return row;
  }
  async create(input: Record<string, unknown>) {
    return this.rpc('create_treasury_destination_candidate', input);
  }
  async issueChallenge(input: Record<string, unknown>) {
    return this.rpc('issue_treasury_destination_challenge', input);
  }
  async verify(input: Record<string, unknown>) {
    return this.rpc('consume_treasury_destination_challenge', input);
  }
  async recordVerificationFailure(input: Record<string, unknown>) {
    return this.rpc('record_treasury_destination_verification_failure', input);
  }
  async transition(input: Record<string, unknown>) {
    return this.rpc('transition_treasury_destination', input);
  }
}
