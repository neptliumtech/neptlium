"use server";

import { revalidatePath } from "next/cache";
import { adminApiRequest, AdminApiError } from "@/lib/api";

export type ActionResult = { readonly ok: true } | { readonly ok: false; readonly error: string };

const GOVERNED_TRANSFER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Approves a governed transfer_execution only. Legacy wallet_transactions rows are
 * read-only and must never be sent here; apps/api enforces the same boundary.
 * Approval does not submit to a provider or confirm settlement.
 */
export async function approveWithdrawal(transferExecutionId: string): Promise<ActionResult> {
  const id = String(transferExecutionId);
  if (!GOVERNED_TRANSFER_ID.test(id)) {
    return { ok: false, error: "Only governed withdrawals (transfer executions) can be approved." };
  }
  try {
    await adminApiRequest(`/v1/admin/withdrawals/${encodeURIComponent(id)}/approve`, {
      method: "POST",
      headers: { "idempotency-key": `withdrawal-approve-${id}` },
      body: JSON.stringify({}),
    });
    revalidatePath("/dashboard/withdrawals"); revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof AdminApiError ? error.message : "Failed to approve withdrawal." };
  }
}
export async function rejectWithdrawal(id: string, reason: string): Promise<ActionResult> {
  try {
    await adminApiRequest(`/v1/admin/withdrawals/${encodeURIComponent(id)}/reject`, {
      method: "POST",
      headers: { "idempotency-key": `withdrawal-reject-${id}` },
      body: JSON.stringify({ reason }),
    });
    revalidatePath("/dashboard/withdrawals"); revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof AdminApiError ? error.message : "Failed to reject withdrawal." };
  }
}
