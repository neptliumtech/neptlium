import { requireAdminUser } from '@/lib/auth';
import {
  getGovernedPendingWithdrawals,
  getLegacyWithdrawalHistory,
  GOVERNED_APPROVABLE_STATE,
  PAGE_SIZE,
  type GovernedWithdrawalRow,
  type LegacyWithdrawalRow,
} from '@/lib/data/withdrawals';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { PaginationRow } from '@/components/admin/PaginationRow';
import { Badge, StatCard } from '@neptlium/ui';
import { ApproveGovernedWithdrawal } from './ApproveGovernedWithdrawal';
import Link from 'next/link';
import { Archive, CheckCircle, Clock } from 'lucide-react';

const UNAVAILABLE = 'Unavailable';

/**
 * Governed amounts are integers in the asset's smallest unit (numeric(78,0)).
 * They are shown exactly as provided; asset precision is not applied and no
 * currency formatting is implied. Values that cannot be represented exactly are
 * shown as unavailable rather than rounded.
 */
function formatAtomicAmount(value: GovernedWithdrawalRow['amount_atomic']): string {
  if (typeof value === 'string' && /^\d+$/.test(value)) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value);
  return UNAVAILABLE;
}

/** Legacy amounts are displayed as provided with their asset; never as dollars. */
function formatLegacyAmount(amount: number | null, asset: string | null): string {
  if (amount === null || !Number.isFinite(Number(amount))) return UNAVAILABLE;
  return `${String(amount)} ${asset ?? ''}`.trim();
}

function text(value: string | null | undefined): string {
  return value === null || value === undefined || value === '' ? UNAVAILABLE : value;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return UNAVAILABLE;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return UNAVAILABLE;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function settle<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch {
    return null;
  }
}

export default async function WithdrawalsPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ page?: string; governedPage?: string; status?: string }>;
}) {
  await requireAdminUser();
  const params = await searchParams;
  const page = Math.max(0, Number(params.page ?? 0) || 0);
  const governedPage = Math.max(0, Number(params.governedPage ?? 0) || 0);

  // Each surface fails closed independently: an unavailable governed queue never
  // falls back to legacy rows, and legacy history never gains actions.
  const [governed, legacy] = await Promise.all([
    settle(getGovernedPendingWithdrawals({ page: governedPage })),
    settle(getLegacyWithdrawalHistory({ page, ...(params.status ? { status: params.status } : {}) })),
  ]);

  const governedRows: GovernedWithdrawalRow[] = governed?.rows ?? [];
  const awaitingApproval = governedRows.filter((row) => row.state === GOVERNED_APPROVABLE_STATE);
  const legacyRows: LegacyWithdrawalRow[] = legacy?.rows ?? [];

  return (
    <div>
      <PageHeader
        title="Withdrawals"
        description="Review governed movement approvals without implying submission or settlement"
      />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 mb-6">
        <StatCard
          label="Governed Queue"
          value={governed ? String(governed.total) : UNAVAILABLE}
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Awaiting Approval (this page)"
          value={governed ? String(awaitingApproval.length) : UNAVAILABLE}
          icon={<CheckCircle className="size-4" />}
        />
        <StatCard
          label="Legacy Records"
          value={legacy ? String(legacy.total) : UNAVAILABLE}
          icon={<Archive className="size-4" />}
        />
      </div>

      {/* Governed approval queue: public.transfer_executions only */}
      <div className="mb-6 rounded-lg border border-warning-border bg-surface-card overflow-hidden">
        <div className="border-b border-border-hairline px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-semibold text-text-primary">Governed approval queue</h2>
            {governed && <Badge tone="warning">{governed.total}</Badge>}
          </div>
          <p className="mt-1 text-[12px] leading-5 text-text-muted">
            Governed transfer executions before approval. Only transfers pending approval can be
            approved. Approval does not submit to a provider or confirm settlement. Amounts are
            shown in atomic (smallest) units of the stated asset.
          </p>
        </div>
        {governed === null ? (
          <div className="px-5 py-8 text-[13px] text-text-muted">
            Governed approval queue unavailable. No approval actions are offered.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border-hairline">
                  {['User', 'Asset', 'Amount (atomic units)', 'State', 'Environment', 'Transfer', 'Requested', 'Actions'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[10px] font-medium text-text-muted uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {governedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-text-muted">
                      No governed withdrawals awaiting approval.
                    </td>
                  </tr>
                ) : (
                  governedRows.map((row) => {
                    const amount = formatAtomicAmount(row.amount_atomic);
                    const asset = text(row.asset);
                    return (
                      <tr key={row.id} className="hover:bg-surface-1/30">
                        <td className="px-4 py-3">
                          <p className="font-medium text-text-primary">{text(row.user_name)}</p>
                          <p className="text-text-muted text-[11px]">{text(row.user_email)}</p>
                        </td>
                        <td className="px-4 py-3 text-text-secondary font-mono">
                          <p>{asset}</p>
                          <p className="text-text-muted text-[11px]">{text(row.network)}</p>
                        </td>
                        <td className="px-4 py-3 font-mono font-medium text-text-primary">{amount}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={row.state} />
                        </td>
                        <td className="px-4 py-3 text-text-muted font-mono text-[11px]">
                          {text(row.environment)}
                        </td>
                        <td className="px-4 py-3 text-text-muted font-mono text-[11px]">{row.id}</td>
                        <td className="px-4 py-3 text-text-muted text-[11px]">
                          {formatDate(row.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          {row.state === GOVERNED_APPROVABLE_STATE ? (
                            <div className="flex items-center gap-2">
                              <ApproveGovernedWithdrawal
                                transferExecutionId={row.id}
                                description={`Approve governed transfer ${row.id} of ${amount} atomic units of ${asset} for ${row.user_email ?? 'this user'}? Approval does not submit to a provider or confirm settlement.`}
                              />
                              <span className="text-[11px] text-text-muted">Rejection unavailable</span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-text-muted">
                              Not approvable until pending approval
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <div className="px-5 pb-4">
              <PaginationRow
                page={governedPage}
                total={governed.total}
                pageSize={PAGE_SIZE}
                param="governedPage"
              />
            </div>
          </div>
        )}
      </div>

      {/* Legacy history: wallet_transactions, read-only, never approvable */}
      <div className="rounded-lg border border-border-default bg-surface-card overflow-hidden">
        <div className="border-b border-border-hairline px-5 py-4">
          <h2 className="text-[14px] font-semibold text-text-primary">
            Legacy activity (read-only, not governed)
          </h2>
          <p className="mt-1 text-[12px] leading-5 text-text-muted">
            Historical wallet transaction records. These are not governed transfer executions and
            cannot be approved, rejected, submitted, or settled here. Governed withdrawal lifecycle
            is visible in{' '}
            <Link href="/dashboard/operations" className="text-accent-primary hover:brightness-110">
              Operations
            </Link>
            .
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-border-hairline">
                {['User', 'Asset', 'Amount', 'Recorded status', 'Counterparty', 'Date'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[10px] font-medium text-text-muted uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {legacy === null ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    Legacy activity unavailable.
                  </td>
                </tr>
              ) : legacyRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    No legacy withdrawal records found.
                  </td>
                </tr>
              ) : (
                legacyRows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-1/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/users/${row.profile_id}`}
                        className="text-accent-primary hover:brightness-110"
                      >
                        {row.user_email ?? row.profile_id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-text-secondary">{text(row.asset)}</td>
                    <td className="px-4 py-3 font-mono text-text-primary">
                      {formatLegacyAmount(row.amount, row.asset)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{text(row.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-text-muted text-[11px]">{text(row.counterparty)}</td>
                    <td className="px-4 py-3 text-text-muted text-[11px]">
                      {formatDate(row.created_at)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4">
        <PaginationRow page={page} total={legacy?.total ?? 0} pageSize={PAGE_SIZE} />
      </div>
    </div>
  );
}
