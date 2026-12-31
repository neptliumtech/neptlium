import { ApiError } from './errors.js';
import {
  WEBHOOK_INGRESS_PROVIDERS,
  WEBHOOK_PROCESSING_STATES,
  UNPROCESSED_WEBHOOK_STATES,
  type AdminRepository,
  type WebhookIngressProvider,
  type WebhookProcessingState,
} from './admin-repository.js';
import {
  DeadlineExceededError,
  withDeadline,
  type ProductHealthReader,
  type ProductHealthSnapshot,
} from './product-health.js';

export const OVERVIEW_RECENT_EVENT_LIMIT = 10;
export const OVERVIEW_PANEL_TIMEOUT_MS = 6_000;
/** Unprocessed deliveries older than this are an attention state. */
export const PROVIDER_INGRESS_BACKLOG_THRESHOLD_MINUTES = 15;

export type AvailablePanel<T> = {
  readonly state: 'available' | 'partial';
  readonly checked_at: string;
  readonly data: T;
};
export type UnavailablePanel = {
  readonly state: 'unavailable';
  readonly checked_at: string;
  readonly reason: string;
};
export type NotConfiguredPanel = {
  readonly state: 'not_configured';
  readonly checked_at: string;
  readonly reason: string;
};
export type OverviewPanel<T> = AvailablePanel<T> | UnavailablePanel | NotConfiguredPanel;

export interface ApprovalQueueSummary {
  readonly id: 'canonical_withdrawals' | 'allocation_requests';
  readonly state: 'available' | 'unavailable';
  /** null when unknown; UNKNOWN != ZERO. */
  readonly count: number | null;
  readonly reason: string | null;
}

export interface RecentAuditEvent {
  readonly id: string;
  readonly actor_user_id: string | null;
  readonly event_type: string;
  readonly resource_type: string;
  readonly resource_id: string;
  readonly created_at: string;
}

export interface ApprovalsData {
  readonly queues: readonly ApprovalQueueSummary[];
}

export interface RecentEventsData {
  readonly limit: number;
  readonly events: readonly RecentAuditEvent[];
}

export type ProviderIngressField =
  | `count.${WebhookProcessingState}`
  | 'environment.test'
  | 'environment.live'
  | 'with_error_code'
  | 'oldest_unprocessed_received_at'
  | 'latest_processed_at';

/**
 * Verified webhook processing state for one provider, read from the durable
 * `provider_webhook_inbox`. Never derived from configuration. Every count is
 * `null` when its read failed (UNKNOWN != ZERO); timestamps are `null` either
 * when no such row exists or when the read failed, distinguished by `unknown`.
 */
export interface ProviderIngressSummary {
  readonly provider: WebhookIngressProvider;
  /** Whether the reads succeeded: all, some, or none. */
  readonly state: 'available' | 'partial' | 'unavailable';
  /**
   * no_deliveries: every state count was read and is 0.
   * attention: dead letters exist, or an unprocessed delivery is older than the threshold.
   * no_attention: deliveries are recorded and every attention check was read and is clear.
   * unknown: an attention check could not be read and no attention fact was established.
   */
  readonly status: 'no_deliveries' | 'attention' | 'no_attention' | 'unknown';
  readonly attention: readonly ('dead_letters' | 'stale_backlog')[];
  readonly counts: Readonly<Record<WebhookProcessingState, number | null>>;
  readonly total: number | null;
  readonly unprocessed: number | null;
  readonly environments: { readonly test: number | null; readonly live: number | null };
  /** Number of rows carrying a last_error_code; codes themselves are not returned. */
  readonly with_error_code: number | null;
  readonly oldest_unprocessed_received_at: string | null;
  readonly latest_processed_at: string | null;
  readonly unknown: readonly ProviderIngressField[];
  readonly reason: string | null;
}

export interface ProviderIngressData {
  readonly backlog_threshold_minutes: number;
  readonly providers: readonly ProviderIngressSummary[];
}

export interface AdminOverview {
  readonly generated_at: string;
  readonly panels: {
    readonly product_health: OverviewPanel<ProductHealthSnapshot>;
    readonly approvals: OverviewPanel<ApprovalsData>;
    readonly provider_ingress: OverviewPanel<ProviderIngressData>;
    readonly engineering: NotConfiguredPanel;
    readonly deployments: NotConfiguredPanel;
    readonly recent_events: OverviewPanel<RecentEventsData>;
  };
}

export interface AdminOverviewDependencies {
  readonly repository: Pick<
    AdminRepository,
    | 'listCanonicalWithdrawals'
    | 'listAllocations'
    | 'listRecentPlatformAuditEvents'
    | 'countProviderWebhooks'
    | 'providerWebhookBoundary'
  >;
  readonly productHealth: ProductHealthReader;
  readonly now?: () => Date;
  readonly panelTimeoutMs?: number;
}

/** Stable, non-sensitive failure reason. Exception messages are never returned. */
function failureReason(error: unknown): string {
  if (error instanceof DeadlineExceededError) return 'timeout';
  if (error instanceof ApiError) return error.code;
  return 'source_unavailable';
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

type Read<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: string };

async function settle<T>(load: () => Promise<T>, timeoutMs: number, valid: (value: unknown) => value is T): Promise<Read<T>> {
  try {
    const value = await withDeadline(() => load(), timeoutMs);
    return valid(value) ? { ok: true, value } : { ok: false, reason: 'count_unavailable' };
  } catch (error) {
    return { ok: false, reason: failureReason(error) };
  }
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isTimestamp = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));

/**
 * Reads one provider's ingress facts. Each read is isolated: a failed read
 * makes only that field unknown. Only counts and two timestamps are read;
 * payloads, event ids, customer identifiers and error codes are never selected.
 */
async function readProviderIngress(
  repository: AdminOverviewDependencies['repository'],
  provider: WebhookIngressProvider,
  nowMs: number,
  readTimeoutMs: number,
): Promise<ProviderIngressSummary> {
  const count = (filter: Parameters<typeof repository.countProviderWebhooks>[1]) =>
    settle(() => repository.countProviderWebhooks(provider, filter), readTimeoutMs, isCount);
  const boundary = (name: Parameters<typeof repository.providerWebhookBoundary>[1]) =>
    settle(() => repository.providerWebhookBoundary(provider, name), readTimeoutMs, isTimestamp);

  const [stateReads, test, live, withErrorCode, oldest, latest] = await Promise.all([
    Promise.all(WEBHOOK_PROCESSING_STATES.map((state) => count({ processing_state: state }))),
    count({ environment: 'test' }),
    count({ environment: 'live' }),
    count({ last_error_code: 'present' }),
    boundary('oldest_unprocessed_received_at'),
    boundary('latest_processed_at'),
  ]);

  const unknown: ProviderIngressField[] = [];
  const reasons: string[] = [];
  const known = <T>(field: ProviderIngressField, read: Read<T>): T | null => {
    if (read.ok) return read.value;
    unknown.push(field);
    reasons.push(read.reason);
    return null;
  };
  const counts = Object.fromEntries(
    WEBHOOK_PROCESSING_STATES.map((state, index) => [state, known(`count.${state}`, stateReads[index]!)]),
  ) as Record<WebhookProcessingState, number | null>;
  const environments = { test: known('environment.test', test), live: known('environment.live', live) };
  const errorCount = known('with_error_code', withErrorCode);
  const iso = (value: string | null) => (value === null ? null : new Date(value).toISOString());
  const oldestUnprocessed = iso(known('oldest_unprocessed_received_at', oldest));
  const latestProcessed = iso(known('latest_processed_at', latest));

  const sum = (states: readonly WebhookProcessingState[]) =>
    states.every((state) => counts[state] !== null)
      ? states.reduce((total, state) => total + (counts[state] ?? 0), 0)
      : null;
  const total = sum(WEBHOOK_PROCESSING_STATES);
  const unprocessed = sum(UNPROCESSED_WEBHOOK_STATES);

  const attention: ProviderIngressSummary['attention'][number][] = [];
  if (counts.dead_letter !== null && counts.dead_letter > 0) attention.push('dead_letters');
  if (
    oldestUnprocessed !== null &&
    nowMs - Date.parse(oldestUnprocessed) > PROVIDER_INGRESS_BACKLOG_THRESHOLD_MINUTES * 60_000
  )
    attention.push('stale_backlog');

  const totalReads = WEBHOOK_PROCESSING_STATES.length + 5;
  const state = unknown.length === 0 ? 'available' : unknown.length === totalReads ? 'unavailable' : 'partial';
  const backlogKnown = !unknown.includes('oldest_unprocessed_received_at');
  const status: ProviderIngressSummary['status'] =
    attention.length > 0
      ? 'attention'
      : total === 0
        ? 'no_deliveries'
        : total !== null && counts.dead_letter !== null && backlogKnown
          ? 'no_attention'
          : 'unknown';

  return {
    provider,
    state,
    status,
    attention,
    counts,
    total,
    unprocessed,
    environments,
    with_error_code: errorCount,
    oldest_unprocessed_received_at: oldestUnprocessed,
    latest_processed_at: latestProcessed,
    unknown,
    reason: reasons[0] ?? null,
  };
}

/**
 * Read-only executive overview. Every panel is resolved independently with its
 * own deadline: a failing or slow source yields an `unavailable` panel with a
 * reason and never fails the overview. Reading the overview performs no audit
 * write, so viewing it cannot manufacture audit evidence.
 */
export async function buildAdminOverview(deps: AdminOverviewDependencies): Promise<AdminOverview> {
  const now = deps.now ?? (() => new Date());
  const timeoutMs = deps.panelTimeoutMs ?? OVERVIEW_PANEL_TIMEOUT_MS;
  const stamp = () => now().toISOString();

  async function panel<T>(
    load: () => Promise<{ state: 'available' | 'partial'; data: T } | UnavailablePanel>,
  ): Promise<OverviewPanel<T>> {
    try {
      const result = await withDeadline(() => load(), timeoutMs);
      if (result.state === 'unavailable') return result;
      return { state: result.state, checked_at: stamp(), data: result.data };
    } catch (error) {
      return { state: 'unavailable', checked_at: stamp(), reason: failureReason(error) };
    }
  }

  async function queue(
    id: ApprovalQueueSummary['id'],
    load: () => Promise<unknown>,
  ): Promise<ApprovalQueueSummary> {
    try {
      // Slightly inside the panel deadline so one slow queue yields `partial`, not a panel timeout.
      const result = record(await withDeadline(() => load(), Math.max(1, Math.floor(timeoutMs * 0.9))));
      const total = result.total;
      const returned = Array.isArray(result.rows) ? result.rows.length : null;
      if (
        typeof total !== 'number' ||
        !Number.isInteger(total) ||
        total < 0 ||
        returned === null ||
        total < returned
      )
        return { id, state: 'unavailable', count: null, reason: 'count_unavailable' };
      return { id, state: 'available', count: total, reason: null };
    } catch (error) {
      return { id, state: 'unavailable', count: null, reason: failureReason(error) };
    }
  }

  const [productHealth, approvals, providerIngress, recentEvents] = await Promise.all([
    panel<ProductHealthSnapshot>(async () => ({
      state: 'available' as const,
      data: await deps.productHealth.read(),
    })),
    panel<ApprovalsData>(async () => {
      const queues = await Promise.all([
        // Same repository method and pending filter as GET /v1/admin/withdrawals/pending/canonical.
        queue('canonical_withdrawals', () =>
          deps.repository.listCanonicalWithdrawals(new URLSearchParams({ page: '0' }), true),
        ),
        // Same repository and pending_review filter as GET /v1/admin/allocations/pending, read
        // through the paged form so the exact total is returned instead of a capped page length.
        queue('allocation_requests', () =>
          deps.repository.listAllocations(
            new URLSearchParams({ page: '0', status: 'pending_review' }),
            false,
          ),
        ),
      ]);
      const available = queues.filter((item) => item.state === 'available').length;
      if (available === 0)
        return { state: 'unavailable' as const, checked_at: stamp(), reason: 'all_sources_unavailable' };
      return {
        state: available === queues.length ? ('available' as const) : ('partial' as const),
        data: { queues },
      };
    }),
    panel<ProviderIngressData>(async () => {
      const nowMs = now().getTime();
      // Slightly inside the panel deadline so one slow read yields `partial`, not a panel timeout.
      const readTimeoutMs = Math.max(1, Math.floor(timeoutMs * 0.9));
      const providers = await Promise.all(
        WEBHOOK_INGRESS_PROVIDERS.map((provider) =>
          readProviderIngress(deps.repository, provider, nowMs, readTimeoutMs),
        ),
      );
      if (providers.every((item) => item.state === 'unavailable'))
        return {
          state: 'unavailable' as const,
          checked_at: stamp(),
          reason: providers[0]?.reason ?? 'all_sources_unavailable',
        };
      return {
        state: providers.every((item) => item.state === 'available')
          ? ('available' as const)
          : ('partial' as const),
        data: { backlog_threshold_minutes: PROVIDER_INGRESS_BACKLOG_THRESHOLD_MINUTES, providers },
      };
    }),
    panel<RecentEventsData>(async () => {
      const rows = await deps.repository.listRecentPlatformAuditEvents(OVERVIEW_RECENT_EVENT_LIMIT);
      const events = rows.flatMap((row): RecentAuditEvent[] => {
        const id = text(row.id);
        const eventType = text(row.event_type);
        const createdAt = text(row.created_at);
        if (!id || !eventType || !createdAt) return [];
        return [
          {
            id,
            actor_user_id: text(row.actor_user_id),
            event_type: eventType,
            resource_type: text(row.resource_type) ?? 'unknown',
            resource_id: text(row.resource_id) ?? 'unknown',
            created_at: createdAt,
          },
        ];
      });
      return {
        state: 'available' as const,
        data: { limit: OVERVIEW_RECENT_EVENT_LIMIT, events },
      };
    }),
  ]);

  return {
    generated_at: stamp(),
    panels: {
      product_health: productHealth,
      approvals,
      provider_ingress: providerIngress,
      // No GitHub App credential exists for this API; no token is used or requested.
      engineering: { state: 'not_configured', checked_at: stamp(), reason: 'github_app_not_connected' },
      deployments: { state: 'not_configured', checked_at: stamp(), reason: 'vercel_access_unavailable' },
      recent_events: recentEvents,
    },
  };
}
