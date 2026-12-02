import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { requireAdminUser } from "@/lib/auth";
import { getPendingWithdrawals } from "@/lib/data/withdrawals";
import { getPendingAllocations } from "@/lib/data/allocations";

function formatAmount(amount: number | null, asset: string | null): string {
  if (amount === null) return "Amount unavailable";
  return `${asset ?? ""} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`.trim();
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export default async function ApprovalCentrePage() {
  await requireAdminUser();
  const [withdrawalResult, allocations] = await Promise.all([
    getPendingWithdrawals(),
    getPendingAllocations(),
  ]);

  const governedWithdrawals = withdrawalResult.rows.filter((row) => row.governed);
  const ungovernedWithdrawals = withdrawalResult.rows.filter((row) => !row.governed);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Centre"
        description="Consolidated view of existing Neptlium approval queues. Decisions remain inside their governed workflows."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-lg border border-border-default bg-surface-card p-5">
          <p className="text-xs text-text-muted">Governed withdrawal approvals</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-text-primary">{governedWithdrawals.length}</p>
          <p className="mt-1 text-xs text-text-muted">Existing API-backed movement approvals</p>
        </section>
        <section className="rounded-lg border border-border-default bg-surface-card p-5">
          <p className="text-xs text-text-muted">Capital allocation reviews</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-text-primary">{allocations.length}</p>
          <p className="mt-1 text-xs text-text-muted">Existing allocation request queue</p>
        </section>
      </div>

      <section className="overflow-hidden rounded-lg border border-border-default bg-surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-border-hairline px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Withdrawal approvals</h2>
            <p className="mt-1 text-xs text-text-muted">Only records explicitly marked as governed are shown as approval requests.</p>
          </div>
          <Link className="text-xs font-medium text-accent-primary hover:underline" href="/dashboard/withdrawals">Open queue</Link>
        </div>
        {governedWithdrawals.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-muted">No governed withdrawal approvals are pending.</p>
        ) : (
          <div className="divide-y divide-border-hairline">
            {governedWithdrawals.map((row) => (
              <div key={row.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text-primary">{row.user_name ?? row.user_email ?? "Requester unavailable"}</p>
                  <p className="mt-1 text-xs text-text-muted">{row.asset ?? "Asset unavailable"} · {formatDate(row.created_at)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-mono text-sm text-text-primary">{formatAmount(row.amount, row.asset)}</p>
                  <StatusBadge status={row.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-lg border border-border-default bg-surface-card">
        <div className="flex items-center justify-between gap-3 border-b border-border-hairline px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-text-primary">Capital allocation reviews</h2>
            <p className="mt-1 text-xs text-text-muted">Existing allocation requests; execution remains a separate governed action.</p>
          </div>
          <Link className="text-xs font-medium text-accent-primary hover:underline" href="/dashboard/allocations">Open queue</Link>
        </div>
        {allocations.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-muted">No allocation reviews are pending.</p>
        ) : (
          <div className="divide-y divide-border-hairline">
            {allocations.map((row) => (
              <div key={row.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text-primary">{row.user_name ?? row.user_email ?? "Requester unavailable"}</p>
                  <p className="mt-1 text-xs text-text-muted">{row.asset ?? "Asset unavailable"} · {formatDate(row.created_at)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-mono text-sm text-text-primary">{formatAmount(row.amount, row.asset)}</p>
                  <StatusBadge status={row.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {ungovernedWithdrawals.length > 0 ? (
        <p className="rounded-lg border border-border-default px-5 py-4 text-xs leading-5 text-text-muted">
          {ungovernedWithdrawals.length} pending withdrawal record(s) are excluded from the governed approval count because their records are not marked as governed. Reconcile them through the existing operations workflow before treating them as approvable.
        </p>
      ) : null}

      <p className="text-xs leading-5 text-text-muted">
        This workspace is an aggregation of existing approval queues, not a new source of financial authority. Approve, reject and execute actions remain in their existing API-backed pages. General company tasks and Temporal approval workflows are not yet connected to this queue.
      </p>
    </div>
  );
}
