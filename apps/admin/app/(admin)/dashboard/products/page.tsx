import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdminUser } from "@/lib/auth";
import { getProductSurfaceHealth } from "@/lib/data/products";

function formatLatency(value: number): string {
  return `${Math.round(value)} ms`;
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export default async function ProductHealthPage() {
  await requireAdminUser();
  const surfaces = await getProductSurfaceHealth();
  const reachable = surfaces.filter((surface) => surface.state === "REACHABLE").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Health"
        description="Live HTTP reachability checks across the eight registered Neptlium application surfaces."
      />
      <section className="rounded-lg border border-border-default bg-surface-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Application endpoints</h2>
            <p className="mt-1 text-xs text-text-muted">{reachable} of {surfaces.length} endpoints responded successfully</p>
          </div>
          <p className="text-[11px] text-text-muted">Checked on page load</p>
        </div>
        <div className="divide-y divide-border-hairline">
          {surfaces.map((surface) => (
            <div key={surface.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-text-primary">{surface.name}</p>
                <p className="mt-1 text-[11px] text-text-muted">{surface.domain}</p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <StatusBadge status={surface.state === "REACHABLE" ? "active" : "failed"} />
                <span className="w-20 text-right font-mono text-text-secondary">
                  {surface.http_status === null ? "No response" : `HTTP ${surface.http_status}`}
                </span>
                <span className="w-16 text-right font-mono text-text-secondary">{formatLatency(surface.latency_ms)}</span>
                <span className="hidden w-40 text-right text-text-muted lg:block">{formatTimestamp(surface.checked_at)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
      <p className="text-xs leading-5 text-text-muted">
        These probes measure public HTTP reachability only. A reachable endpoint is not proof of application readiness, provider connectivity, authentication health or correct financial processing.
      </p>
    </div>
  );
}
