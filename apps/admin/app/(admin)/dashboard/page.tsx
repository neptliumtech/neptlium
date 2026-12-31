import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Activity, CircleAlert, FileText, Globe2, Inbox, Layers3, ShieldCheck } from "lucide-react";
import { Badge, EmptyState, StatCard } from "@neptlium/ui";
import { requireAdminUser } from "@/lib/auth";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  getExecutiveOverview,
  type ApprovalQueueSummary,
  type OverviewPanel,
  type PanelState,
  type ProductHealthEntry,
  type ProductHealthSnapshot,
  type ProviderIngressData,
  type ProviderIngressSummary,
  type RecentAuditEvent,
  type WebhookProcessingState,
} from "@/lib/data/overview";

type Tone = ComponentProps<typeof Badge>["tone"];

const PANEL_STATE: Record<PanelState, { readonly label: string; readonly tone: Tone }> = {
  available: { label: "Available", tone: "success" },
  partial: { label: "Partial", tone: "warning" },
  unavailable: { label: "Unavailable", tone: "danger" },
  not_configured: { label: "Not configured", tone: "neutral" },
};

const PRODUCT_STATE: Record<ProductHealthEntry["state"], { readonly label: string; readonly tone: Tone }> = {
  reachable: { label: "Reachable", tone: "success" },
  ready: { label: "Ready", tone: "success" },
  degraded: { label: "Degraded", tone: "warning" },
  http_error: { label: "HTTP error", tone: "danger" },
  unavailable: { label: "Unavailable", tone: "danger" },
  not_configured: { label: "Not configured", tone: "neutral" },
};

const FRESHNESS: Record<ProductHealthEntry["freshness"], { readonly label: string; readonly tone: Tone }> = {
  fresh: { label: "Fresh", tone: "neutral" },
  stale: { label: "Stale", tone: "warning" },
  unavailable: { label: "No current observation", tone: "neutral" },
};

const REASONS: Record<string, string> = {
  target_not_configured: "No endpoint configured on the API",
  invalid_target: "Configured endpoint rejected (https only, no embedded credentials)",
  timeout: "Timed out",
  network_error: "No response",
  readiness_unavailable: "Readiness check failed",
  database_not_configured: "Database not configured",
  database_degraded: "Database degraded",
  governed_financial_storage_not_ready: "Governed financial storage not ready",
  source_unavailable: "Source unavailable",
  all_sources_unavailable: "No approval queue could be read",
  count_unavailable: "Count could not be established",
  admin_data_unavailable: "Administrative data unavailable",
  admin_storage_unavailable: "Administrative storage unavailable",
  github_app_not_connected: "No GitHub App credential is connected to the API",
  vercel_access_unavailable: "No Vercel access is connected to the API",
  invalid_response: "The API returned an unrecognised response",
  api_unavailable: "The administrative API is unavailable",
  api_timeout: "The administrative API timed out",
  api_not_configured: "The administrative API is not configured",
};

const QUEUES: Record<ApprovalQueueSummary["id"], { readonly label: string; readonly href: string }> = {
  // /dashboard/withdrawals reads legacy wallet_transactions; the operations view reads canonical withdrawals.
  canonical_withdrawals: { label: "Governed withdrawals awaiting approval", href: "/dashboard/operations" },
  allocation_requests: { label: "Allocation requests pending review", href: "/dashboard/allocations" },
};

const INGRESS_PROVIDERS: Record<ProviderIngressSummary["provider"], string> = {
  stripe: "Stripe",
  alchemy: "Alchemy",
};

// Derived only from inbox rows. No state here is derived from provider configuration.
const INGRESS_STATUS: Record<ProviderIngressSummary["status"], { readonly label: string; readonly tone: Tone }> = {
  no_deliveries: { label: "No deliveries recorded", tone: "neutral" },
  no_attention: { label: "No dead letters or backlog", tone: "neutral" },
  attention: { label: "Attention", tone: "warning" },
  unknown: { label: "Unknown", tone: "warning" },
};

const INGRESS_ATTENTION: Record<ProviderIngressSummary["attention"][number], { readonly tone: Tone }> = {
  dead_letters: { tone: "danger" },
  stale_backlog: { tone: "warning" },
};

const INGRESS_STATES: readonly { readonly state: WebhookProcessingState; readonly label: string }[] = [
  { state: "received", label: "Received" },
  { state: "processing", label: "Processing" },
  { state: "processed", label: "Processed" },
  { state: "failed", label: "Failed (retryable)" },
  { state: "dead_letter", label: "Dead letter" },
];

function reasonLabel(reason: string | null): string {
  if (!reason) return "Unavailable";
  if (/^http_\d{3}$/.test(reason)) return `HTTP ${reason.slice(5)}`;
  return REASONS[reason] ?? reason.replaceAll("_", " ");
}

function formatTimestamp(value: string | null): string {
  if (!value) return "Not checked";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unknown time"
    : date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC",
        timeZoneName: "short",
      });
}

function Panel<T>({
  title,
  description,
  icon,
  panel,
  className,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly icon: ReactNode;
  readonly panel: OverviewPanel<T>;
  readonly className?: string;
  readonly children: (data: T) => ReactNode;
}) {
  const state = PANEL_STATE[panel.state];
  return (
    <section className={`rounded-lg border border-border-default bg-surface-card ${className ?? ""}`}>
      <div className="flex items-start justify-between gap-3 border-b border-border-hairline px-5 py-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 text-text-muted" aria-hidden="true">{icon}</span>
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-text-primary">{title}</h2>
            <p className="mt-1 text-[11px] leading-4 text-text-muted">{description}</p>
          </div>
        </div>
        <Badge tone={state.tone}>{state.label}</Badge>
      </div>
      {"data" in panel ? (
        children(panel.data)
      ) : (
        <PanelUnavailable state={panel.state} reason={panel.reason} checkedAt={panel.checked_at} />
      )}
    </section>
  );
}

function PanelUnavailable({
  state,
  reason,
  checkedAt,
}: {
  readonly state: "unavailable" | "not_configured";
  readonly reason: string;
  readonly checkedAt: string | null;
}) {
  return (
    <EmptyState
      icon={<CircleAlert className="size-4" />}
      title={state === "not_configured" ? "Not configured" : "Unavailable"}
      description={`${reasonLabel(reason)}.${checkedAt ? ` Checked ${formatTimestamp(checkedAt)}.` : ""}`}
    />
  );
}

function ProductRow({ product }: { readonly product: ProductHealthEntry }) {
  const state = PRODUCT_STATE[product.state];
  const freshness = FRESHNESS[product.freshness];
  const detail =
    product.source === "api_readiness"
      ? product.readiness
        ? `Database ${product.readiness.database.replaceAll("_", " ")} · Governed storage ${product.readiness.governed_financial_storage.replaceAll("_", " ")}`
        : reasonLabel(product.reason)
      : product.http_status !== null
        ? `HTTP ${product.http_status}${product.latency_ms !== null ? ` · ${Math.round(product.latency_ms)} ms` : ""}`
        : reasonLabel(product.reason);
  return (
    <div className="flex flex-col gap-2 px-5 py-3 md:flex-row md:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-text-primary">{product.name}</p>
        <p className="mt-0.5 truncate text-[11px] text-text-muted">
          {product.source === "api_readiness" ? "In-process readiness (same as /v1/health)" : (product.host ?? "No endpoint configured")}
        </p>
      </div>
      <p className="font-mono text-[11px] text-text-secondary md:w-72 md:text-right">{detail}</p>
      <div className="flex items-center gap-2 md:w-64 md:justify-end">
        <Badge tone={state.tone}>{state.label}</Badge>
        <Badge tone={freshness.tone}>{freshness.label}</Badge>
      </div>
      <p className="text-[11px] text-text-muted md:w-36 md:text-right">{formatTimestamp(product.checked_at)}</p>
    </div>
  );
}

function ProductHealth({ snapshot }: { readonly snapshot: ProductHealthSnapshot }) {
  return (
    <div>
      {snapshot.configured_targets === 0 && (
        <p className="border-b border-border-hairline px-5 py-3 text-[11px] leading-4 text-text-muted">
          No product endpoints are configured on the API, so no product surface is probed. Configure
          NEPTLIUM_PRODUCT_HEALTH_TARGETS on the API to enable reachability checks.
        </p>
      )}
      {snapshot.invalid_entries > 0 && (
        <p className="border-b border-border-hairline px-5 py-3 text-[11px] leading-4 text-text-muted">
          {snapshot.invalid_entries} configured target entr{snapshot.invalid_entries === 1 ? "y was" : "ies were"} rejected.
        </p>
      )}
      <div className="divide-y divide-border-hairline">
        {snapshot.products.map((product) => (
          <ProductRow key={product.id} product={product} />
        ))}
      </div>
      <p className="border-t border-border-hairline px-5 py-3 text-[10px] leading-4 text-text-muted">
        Results are cached on the API for {snapshot.ttl_seconds}s. HTTP probes measure reachability only: a reachable
        endpoint is not proof of application readiness, provider connectivity, authentication health or correct
        financial processing.
      </p>
    </div>
  );
}

function Approvals({ queues }: { readonly queues: readonly ApprovalQueueSummary[] }) {
  return (
    <div className="space-y-3 p-4">
      {queues.map((queue) => {
        const meta = QUEUES[queue.id];
        return (
          <Link key={queue.id} href={meta.href} className="block rounded-md hover:brightness-[0.98]">
            <StatCard
              label={meta.label}
              value={queue.state === "available" && queue.count !== null ? String(queue.count) : "Unknown"}
              {...(queue.state === "available"
                ? {}
                : { delta: `Unavailable: ${reasonLabel(queue.reason)}`, deltaTone: "negative" as const })}
            />
          </Link>
        );
      })}
      <p className="text-[10px] leading-4 text-text-muted">
        Queue sizes only. A pending item is not approved, submitted, settled or reconciled.
      </p>
    </div>
  );
}

function countLabel(value: number | null): string {
  return value === null ? "Unknown" : String(value);
}

function boundaryLabel(provider: ProviderIngressSummary, field: "oldest_unprocessed_received_at" | "latest_processed_at") {
  if (provider.unknown.includes(field)) return "Unknown";
  const value = provider[field];
  return value === null ? "None" : formatTimestamp(value);
}

function ProviderIngressRow({ provider, thresholdMinutes }: { readonly provider: ProviderIngressSummary; readonly thresholdMinutes: number }) {
  const name = INGRESS_PROVIDERS[provider.provider];
  const badges: { readonly label: string; readonly tone: Tone }[] =
    provider.state === "unavailable"
      ? [PANEL_STATE.unavailable]
      : provider.status === "attention"
        ? provider.attention.map((item) => ({
            label:
              item === "dead_letters"
                ? `Dead letters: ${countLabel(provider.counts.dead_letter)}`
                : `Unprocessed older than ${thresholdMinutes} min`,
            tone: INGRESS_ATTENTION[item].tone,
          }))
        : [INGRESS_STATUS[provider.status]];
  if (provider.state === "partial") badges.push(PANEL_STATE.partial);

  return (
    <div className="space-y-3 px-5 py-4">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <p className="text-[13px] font-medium text-text-primary">{name}</p>
        <div className="flex flex-wrap items-center gap-2">
          {badges.map((badge) => (
            <Badge key={badge.label} tone={badge.tone}>{badge.label}</Badge>
          ))}
        </div>
      </div>
      {provider.state === "unavailable" ? (
        <p className="text-[11px] text-text-muted">{reasonLabel(provider.reason)}. No ingress fact could be read for {name}.</p>
      ) : provider.status === "no_deliveries" ? (
        <p className="text-[11px] leading-4 text-text-muted">
          No {name} webhook deliveries have been recorded in the inbox. Every state count was read and is 0.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {INGRESS_STATES.map(({ state, label }) => (
              <div key={state}>
                <dt className="text-[10px] uppercase tracking-wide text-text-muted">{label}</dt>
                <dd className="font-mono text-[13px] text-text-primary">{countLabel(provider.counts[state])}</dd>
              </div>
            ))}
          </dl>
          <dl className="grid gap-2 text-[11px] md:grid-cols-4">
            <div>
              <dt className="text-text-muted">Oldest unprocessed</dt>
              <dd className="text-text-secondary">{boundaryLabel(provider, "oldest_unprocessed_received_at")}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Most recent processed</dt>
              <dd className="text-text-secondary">{boundaryLabel(provider, "latest_processed_at")}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Provider environment</dt>
              <dd className="font-mono text-text-secondary">
                live-mode {countLabel(provider.environments.live)} · test-mode {countLabel(provider.environments.test)}
              </dd>
            </div>
            <div>
              <dt className="text-text-muted">Rows with an error code</dt>
              <dd className="font-mono text-text-secondary">{countLabel(provider.with_error_code)}</dd>
            </div>
          </dl>
        </>
      )}
    </div>
  );
}

function ProviderIngress({ data }: { readonly data: ProviderIngressData }) {
  return (
    <div>
      <div className="divide-y divide-border-hairline">
        {data.providers.map((provider) => (
          <ProviderIngressRow key={provider.provider} provider={provider} thresholdMinutes={data.backlog_threshold_minutes} />
        ))}
      </div>
      <p className="border-t border-border-hairline px-5 py-3 text-[10px] leading-4 text-text-muted">
        Signature-verified deliveries recorded in the API&apos;s provider webhook inbox, across provider environments.
        Provider configuration is not shown and is not evidence that deliveries arrive. A processed delivery is provider
        evidence only: it is not settlement, ledger posting or reconciliation. Unknown counts are never shown as zero.
      </p>
    </div>
  );
}

function RecentEvents({ events }: { readonly events: readonly RecentAuditEvent[] }) {
  if (events.length === 0)
    return <EmptyState icon={<FileText className="size-4" />} title="No platform audit events recorded" />;
  return (
    <div className="divide-y divide-border-hairline">
      {events.map((event) => (
        <div key={event.id} className="flex flex-col gap-1 px-5 py-3 md:flex-row md:items-center md:gap-4">
          <p className="min-w-0 flex-1 font-mono text-[12px] text-text-primary">{event.event_type}</p>
          <p className="truncate text-[11px] text-text-secondary md:w-72">
            {event.resource_type} · <span className="font-mono">{event.resource_id}</span>
          </p>
          <p className="font-mono text-[11px] text-text-muted md:w-28">
            {event.actor_user_id ? `${event.actor_user_id.slice(0, 8)}…` : "System"}
          </p>
          <p className="text-[11px] text-text-muted md:w-36 md:text-right">{formatTimestamp(event.created_at)}</p>
        </div>
      ))}
    </div>
  );
}

export default async function DashboardPage() {
  await requireAdminUser();
  const overview = await getExecutiveOverview();
  const { panels } = overview;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive overview"
        description={`Neptlium One: product health, governed queues, provider ingress and recent audit evidence. Each panel reports its own source and state.${overview.generated_at ? ` Generated ${formatTimestamp(overview.generated_at)}.` : ""}`}
      />

      <Panel
        title="Product health"
        description="Server-side probes of configured product endpoints and the API's own readiness."
        icon={<Activity className="size-4" />}
        panel={panels.product_health}
      >
        {(snapshot) => <ProductHealth snapshot={snapshot} />}
      </Panel>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          title="Pending approvals"
          description="Counts from the governed review queues."
          icon={<ShieldCheck className="size-4" />}
          panel={panels.approvals}
        >
          {(data) => <Approvals queues={data.queues} />}
        </Panel>
        <Panel
          title="Engineering"
          description="Open pull requests and CI status."
          icon={<Layers3 className="size-4" />}
          panel={panels.engineering}
        >
          {() => null}
        </Panel>
        <Panel
          title="Deployments"
          description="Production and preview deployment state."
          icon={<Globe2 className="size-4" />}
          panel={panels.deployments}
        >
          {() => null}
        </Panel>
      </div>

      <Panel
        title="Provider ingress"
        description="Stripe and Alchemy webhook processing recorded in Neptlium's durable inbox."
        icon={<Inbox className="size-4" />}
        panel={panels.provider_ingress}
      >
        {(data) => <ProviderIngress data={data} />}
      </Panel>

      <Panel
        title="Recent important events"
        description="Latest entries from the append-only platform audit log (read-only)."
        icon={<FileText className="size-4" />}
        panel={panels.recent_events}
      >
        {(data) => <RecentEvents events={data.events} />}
      </Panel>
    </div>
  );
}
