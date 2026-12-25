import { PageHeader } from "@/components/layout/PageHeader";
import { requireAdminUser } from "@/lib/auth";
import { getPlatformAuditEvents } from "@/lib/data/audit";

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Timestamp unavailable"
    : date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      });
}

function shortId(value: string | null): string {
  if (!value) return "System";
  return value.length > 16 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
}

export default async function AuditPage() {
  await requireAdminUser();
  const result = await getPlatformAuditEvents({ page: 0 });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evidence & Audit"
        description="Append-only operational events recorded by the canonical Neptlium platform audit service."
        badge={<span className="rounded border border-border-default px-2 py-1 text-[10px] font-medium text-text-muted">READ ONLY</span>}
      />

      <section className="overflow-hidden rounded-lg border border-border-default bg-surface-card">
        <div className="flex items-center justify-between border-b border-border-hairline px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Platform audit events</h2>
            <p className="mt-1 text-xs text-text-muted">
              {result.total.toLocaleString("en-US")} recorded events · newest first · 50 per page
            </p>
          </div>
        </div>

        {result.rows.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-text-primary">No audit events recorded</p>
            <p className="mt-1 text-xs text-text-muted">
              The audit store returned an empty result. No activity has been invented or inferred.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs" aria-label="Platform audit events">
              <thead className="border-b border-border-hairline text-text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">Time</th>
                  <th className="px-5 py-3 font-medium">Event</th>
                  <th className="px-5 py-3 font-medium">Resource</th>
                  <th className="px-5 py-3 font-medium">Actor</th>
                  <th className="px-5 py-3 font-medium">Request ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {result.rows.map((event) => (
                  <tr key={event.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-text-secondary">{formatTimestamp(event.created_at)}</td>
                    <td className="px-5 py-3 font-medium text-text-primary">{event.event_type}</td>
                    <td className="px-5 py-3 text-text-secondary">
                      <span>{event.resource_type}</span>
                      <span className="ml-2 font-mono text-text-muted">{shortId(event.resource_id)}</span>
                    </td>
                    <td className="px-5 py-3 font-mono text-text-secondary">{shortId(event.actor_user_id)}</td>
                    <td className="px-5 py-3 font-mono text-text-muted">{shortId(event.request_id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
