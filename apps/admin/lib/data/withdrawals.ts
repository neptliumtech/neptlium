import { adminApiRequest } from "@/lib/api";
export const PAGE_SIZE = 50;

/** The only transfer_execution state the governed approve_transfer_execution RPC accepts. */
export const GOVERNED_APPROVABLE_STATE = "pending_approval";

/**
 * Governed withdrawal (public.transfer_executions) as returned by
 * GET /v1/admin/withdrawals/pending/canonical. amount_atomic is an integer in the
 * asset's smallest unit (numeric(78,0)); asset precision is not applied here.
 */
export interface GovernedWithdrawalRow {
  id: string; owner_id: string; alias_id: string | null; asset: string | null; network: string | null;
  rail: string | null; amount_atomic: string | number | null; state: string; environment: string | null;
  created_at: string; updated_at: string | null; user_email: string | null; user_name: string | null;
}

/** Legacy wallet_transactions withdrawal rows. Read-only: not governed, never approvable. */
export interface LegacyWithdrawalRow {
  id: string; profile_id: string; asset: string | null; amount: number | null; status: string;
  reference: string | null; counterparty: string | null; created_at: string;
  user_email: string | null; user_name: string | null; governed: boolean;
}

export async function getGovernedPendingWithdrawals(params: { page?: number } = {}) {
  const query = new URLSearchParams({ page: String(params.page ?? 0) });
  return adminApiRequest<{ rows: GovernedWithdrawalRow[]; total: number }>(`/v1/admin/withdrawals/pending/canonical?${query}`);
}
export async function getLegacyWithdrawalHistory(params: { page?: number; status?: string }) {
  const query = new URLSearchParams({ page: String(params.page ?? 0) });
  if (params.status) query.set("status", params.status);
  return adminApiRequest<{ rows: LegacyWithdrawalRow[]; total: number }>(`/v1/admin/withdrawals?${query}`);
}
