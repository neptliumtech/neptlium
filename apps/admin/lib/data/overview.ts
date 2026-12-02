import { adminApiRequest, AdminApiError } from "@/lib/api";

export type PanelState = "available" | "partial" | "unavailable" | "not_configured";

export type OverviewPanel<T> =
  | { readonly state: "available" | "partial"; readonly checked_at: string; readonly data: T }
  | { readonly state: "unavailable" | "not_configured"; readonly checked_at: string | null; readonly reason: string };

export type ProductHealthState =
  | "reachable"
  | "http_error"
  | "ready"
  | "degraded"
  | "unavailable"
  | "not_configured";

export interface ProductHealthEntry {
  readonly id: string;
  readonly name: string;
  readonly source: "http_probe" | "api_readiness";
  readonly state: ProductHealthState;
  readonly reason: string | null;
  readonly host: string | null;
  readonly http_status: number | null;
  readonly latency_ms: number | null;
  readonly checked_at: string | null;
  readonly freshness: "fresh" | "stale" | "unavailable";
  readonly readiness: { readonly database: string; readonly governed_financial_storage: string } | null;
}

export interface ProductHealthSnapshot {
  readonly ttl_seconds: number;
  readonly configured_targets: number;
  readonly invalid_entries: number;
  readonly products: readonly ProductHealthEntry[];
}

export interface ApprovalQueueSummary {
  readonly id: "canonical_withdrawals" | "allocation_requests";
  readonly state: "available" | "unavailable";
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

export interface ExecutiveOverview {
  readonly generated_at: string | null;
  readonly panels: {
    readonly product_health: OverviewPanel<ProductHealthSnapshot>;
    readonly approvals: OverviewPanel<{ readonly queues: readonly ApprovalQueueSummary[] }>;
    readonly engineering: OverviewPanel<never>;
    readonly deployments: OverviewPanel<never>;
    readonly recent_events: OverviewPanel<{ readonly limit: number; readonly events: readonly RecentAuditEvent[] }>;
  };
}

const PANEL_KEYS = ["product_health", "approvals", "engineering", "deployments", "recent_events"] as const;
type PanelKey = (typeof PANEL_KEYS)[number];

function unavailable(reason: string): { readonly state: "unavailable"; readonly checked_at: null; readonly reason: string } {
  return { state: "unavailable", checked_at: null, reason };
}

/** A panel whose shape cannot be trusted renders as unavailable rather than as data. */
function normalizePanel(value: unknown): OverviewPanel<never> {
  if (!value || typeof value !== "object") return unavailable("invalid_response");
  const panel = value as { state?: unknown; reason?: unknown; data?: unknown };
  if (panel.state === "available" || panel.state === "partial")
    return panel.data && typeof panel.data === "object" ? (value as OverviewPanel<never>) : unavailable("invalid_response");
  if (panel.state === "unavailable" || panel.state === "not_configured")
    return typeof panel.reason === "string" ? (value as OverviewPanel<never>) : unavailable("invalid_response");
  return unavailable("invalid_response");
}

/**
 * Reads GET /v1/admin/overview. Never throws: if the request itself fails,
 * every panel is returned as unavailable with the API error code so the page
 * still renders each panel independently.
 */
export async function getExecutiveOverview(): Promise<ExecutiveOverview> {
  let payload: unknown;
  try {
    payload = await adminApiRequest<unknown>("/v1/admin/overview");
  } catch (error) {
    const reason = error instanceof AdminApiError ? error.code : "api_unavailable";
    return {
      generated_at: null,
      panels: {
        product_health: unavailable(reason),
        approvals: unavailable(reason),
        engineering: unavailable(reason),
        deployments: unavailable(reason),
        recent_events: unavailable(reason),
      },
    };
  }
  const body = (payload && typeof payload === "object" ? payload : {}) as {
    generated_at?: unknown;
    panels?: Partial<Record<PanelKey, unknown>>;
  };
  const panels = body.panels && typeof body.panels === "object" ? body.panels : {};
  return {
    generated_at: typeof body.generated_at === "string" ? body.generated_at : null,
    panels: {
      product_health: normalizePanel(panels.product_health),
      approvals: normalizePanel(panels.approvals),
      engineering: normalizePanel(panels.engineering),
      deployments: normalizePanel(panels.deployments),
      recent_events: normalizePanel(panels.recent_events),
    },
  };
}
