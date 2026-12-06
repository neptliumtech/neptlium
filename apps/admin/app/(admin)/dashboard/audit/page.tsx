import Link from "next/link";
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

const PAGE_SIZE = 50;
const MAX_PAGE = 10_000;

type SearchParams = Record<string, string | string[] | undefined>;

function readFilter(value: SearchParams[string]) {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const eventType = readFilter(params.event_type);
  const resourceType = readFilter(params.resource_type);
  const requestedPage = typeof params.page === "string" && /^\d{1,5}$/.test(params.page)
    ? Number(params.page)
    : 1;
  const page = Math.max(1, Math.min(MAX_PAGE, requestedPage));
  const parsedCutoff = typeof params.as_of === "string" ? Date.parse(params.as_of) : NaN;
  const now = Date.now();
  const cutoff = Number.isFinite(parsedCutoff) && parsedCutoff <= now ? parsedCutoff : now;
  const asOf = new Date(cutoff).toISOString();
  const result = await getPlatformAuditEvents({ page: page - 1, eventType, resourceType, asOf });
  const hasNext = page < MAX_PAGE && page * PAGE_SIZE < result.total;

  function pageHref(nextPage: number) {
    const query = new URLSearchParams({ page: String(nextPage), as_of: asOf });
    if (eventType) query.set("event_type", eventType);
    if (resourceType) query.set("resource_type", resourceType);
    return `/dashboard/audit?${query}`;
  }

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

        <form action="/dashboard/audit" className="flex flex-wrap items-end gap-3 border-b border-border-hairline px-5 py-4">
          <label className="grid min-w-0 gap-1 text-xs font-medium text-text-secondary">
            Event type
            <input name="event_type" defaultValue={eventType} maxLength={120} className="min-h-11 rounded border border-border-default bg-surface-1 px-3 text-text-primary" />
          </label>
          <label className="grid min-w-0 gap-1 text-xs font-medium text-text-secondary">
            Resource type
            <input name="resource_type" defaultValue={resourceType} maxLength={120} className="min-h-11 rounded border border-border-default bg-surface-1 px-3 text-text-primary" />
          </label>
          <button type="submit" className="min-h-11 rounded border border-border-default px-4 text-sm font-medium text-text-primary">Apply filters</button>
          <Link href="/dashboard/audit" className="inline-flex min-h-11 items-center px-3 text-sm text-text-secondary">Reset</Link>
        </form>

        {result.rows.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-text-primary">{eventType || resourceType ? "No audit events match these filters" : page > 1 ? "No audit events on this page" : "No audit events recorded"}</p>
            <p className="mt-1 text-xs text-text-muted">
              {eventType || resourceType ? "Try changing or clearing the filters." : "Refresh the list to check for newer events."}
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
        <nav aria-label="Audit pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border-hairline px-5 py-3 text-sm text-text-secondary">
          <span>Page {page.toLocaleString("en-US")}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link className="inline-flex min-h-11 items-center rounded border border-border-default px-3" href={pageHref(page - 1)}>Previous</Link> : null}
            {hasNext ? <Link className="inline-flex min-h-11 items-center rounded border border-border-default px-3" href={pageHref(page + 1)}>Next</Link> : null}
          </div>
        </nav>
      </section>
    </div>
  );
}
