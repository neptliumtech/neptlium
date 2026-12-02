import { ApiError } from './errors.js';
import type { AdminRepository } from './admin-repository.js';
import {
  DeadlineExceededError,
  withDeadline,
  type ProductHealthReader,
  type ProductHealthSnapshot,
} from './product-health.js';

export const OVERVIEW_RECENT_EVENT_LIMIT = 10;
export const OVERVIEW_PANEL_TIMEOUT_MS = 6_000;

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

export interface AdminOverview {
  readonly generated_at: string;
  readonly panels: {
    readonly product_health: OverviewPanel<ProductHealthSnapshot>;
    readonly approvals: OverviewPanel<ApprovalsData>;
    readonly engineering: NotConfiguredPanel;
    readonly deployments: NotConfiguredPanel;
    readonly recent_events: OverviewPanel<RecentEventsData>;
  };
}

export interface AdminOverviewDependencies {
  readonly repository: Pick<
    AdminRepository,
    'listCanonicalWithdrawals' | 'listAllocations' | 'listRecentPlatformAuditEvents'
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

  const [productHealth, approvals, recentEvents] = await Promise.all([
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
      // No GitHub App credential exists for this API; no token is used or requested.
      engineering: { state: 'not_configured', checked_at: stamp(), reason: 'github_app_not_connected' },
      deployments: { state: 'not_configured', checked_at: stamp(), reason: 'vercel_access_unavailable' },
      recent_events: recentEvents,
    },
  };
}
