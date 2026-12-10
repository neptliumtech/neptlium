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

export type WebhookProcessingState = "received" | "processing" | "processed" | "failed" | "dead_letter";

/** Verified webhook processing facts from the API's durable inbox; never configuration. */
export interface ProviderIngressSummary {
  readonly provider: "stripe" | "alchemy";
  readonly state: "available" | "partial" | "unavailable";
  readonly status: "no_deliveries" | "attention" | "no_attention" | "unknown";
  readonly attention: readonly ("dead_letters" | "stale_backlog")[];
  /** null when unknown; UNKNOWN != ZERO. */
  readonly counts: Readonly<Record<WebhookProcessingState, number | null>>;
  readonly total: number | null;
  readonly unprocessed: number | null;
  readonly environments: { readonly test: number | null; readonly live: number | null };
  readonly with_error_code: number | null;
  readonly oldest_unprocessed_received_at: string | null;
  readonly latest_processed_at: string | null;
  /** Fields whose read failed; a null timestamp not listed here means no such delivery exists. */
  readonly unknown: readonly string[];
  readonly reason: string | null;
}

export interface ProviderIngressData {
  readonly backlog_threshold_minutes: number;
  readonly providers: readonly ProviderIngressSummary[];
}

export interface ExecutiveOverview {
  readonly generated_at: string | null;
  readonly panels: {
    readonly product_health: OverviewPanel<ProductHealthSnapshot>;
    readonly approvals: OverviewPanel<{ readonly queues: readonly ApprovalQueueSummary[] }>;
    readonly provider_ingress: OverviewPanel<ProviderIngressData>;
    readonly engineering: OverviewPanel<never>;
    readonly deployments: OverviewPanel<never>;
    readonly recent_events: OverviewPanel<{ readonly limit: number; readonly events: readonly RecentAuditEvent[] }>;
  };
}

const PANEL_KEYS = ["product_health", "approvals", "provider_ingress", "engineering", "deployments", "recent_events"] as const;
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

const WEBHOOK_STATES: readonly WebhookProcessingState[] = ["received", "processing", "processed", "failed", "dead_letter"];
const isCount = (value: unknown) => value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
const isTime = (value: unknown) => value === null || (typeof value === "string" && !Number.isNaN(Date.parse(value)));

function isProviderIngressSummary(value: unknown): value is ProviderIngressSummary {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  const counts = item.counts as Record<string, unknown> | null | undefined;
  const environments = item.environments as Record<string, unknown> | null | undefined;
  return (
    (item.provider === "stripe" || item.provider === "alchemy") &&
    ["available", "partial", "unavailable"].includes(item.state as string) &&
    ["no_deliveries", "attention", "no_attention", "unknown"].includes(item.status as string) &&
    Array.isArray(item.attention) &&
    item.attention.every((entry) => entry === "dead_letters" || entry === "stale_backlog") &&
    !!counts && typeof counts === "object" && WEBHOOK_STATES.every((state) => isCount(counts[state])) &&
    !!environments && typeof environments === "object" && isCount(environments.test) && isCount(environments.live) &&
    isCount(item.total) && isCount(item.unprocessed) && isCount(item.with_error_code) &&
    isTime(item.oldest_unprocessed_received_at) && isTime(item.latest_processed_at) &&
    Array.isArray(item.unknown) && item.unknown.every((entry) => typeof entry === "string") &&
    (item.reason === null || typeof item.reason === "string")
  );
}

/** Provider ingress data is rendered only when every provider entry has the expected shape. */
function normalizeProviderIngress(value: unknown): OverviewPanel<ProviderIngressData> {
  const panel = normalizePanel(value) as OverviewPanel<ProviderIngressData>;
  if (!("data" in panel)) return panel;
  const { backlog_threshold_minutes: threshold, providers } = panel.data;
  if (typeof threshold !== "number" || !Array.isArray(providers) || !providers.every(isProviderIngressSummary))
    return unavailable("invalid_response");
  return panel;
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
        provider_ingress: unavailable(reason),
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
      provider_ingress: normalizeProviderIngress(panels.provider_ingress),
      engineering: normalizePanel(panels.engineering),
      deployments: normalizePanel(panels.deployments),
      recent_events: normalizePanel(panels.recent_events),
    },
  };
}
