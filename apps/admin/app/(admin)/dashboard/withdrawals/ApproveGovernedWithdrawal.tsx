"use client";

import { useState } from "react";
import { Button } from "@neptlium/ui";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { approveWithdrawal } from "./actions";

/** Approve control for a governed transfer_execution in pending_approval. */
export function ApproveGovernedWithdrawal({
  transferExecutionId,
  description,
}: {
  readonly transferExecutionId: string;
  readonly description: string;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-1">
      <ConfirmDialog
        trigger={
          <Button variant="primary" size="sm">
            Approve
          </Button>
        }
        title="Approve governed withdrawal"
        description={description}
        confirmLabel="Approve"
        onConfirm={async () => {
          setError(null);
          const result = await approveWithdrawal(transferExecutionId);
          if (!result.ok) setError(result.error);
        }}
      />
      {error && (
        <p role="alert" className="text-[11px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
