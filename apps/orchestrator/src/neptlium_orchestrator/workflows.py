import asyncio
from datetime import timedelta

from temporalio import workflow

from .contracts import (
    ApprovalDecision,
    ApprovalRequest,
    validate_approval_decision,
    validate_approval_request,
)


@workflow.defn(name="neptlium.approval.v1")
class ApprovalWorkflow:
    def __init__(self) -> None:
        self._request: ApprovalRequest | None = None
        self._decision: ApprovalDecision | None = None

    @workflow.signal
    def resolve(self, decision: ApprovalDecision) -> None:
        if self._request is None:
            raise ValueError("approval request has not been initialized")
        if self._decision is not None:
            raise ValueError("approval has already been resolved")
        validate_approval_decision(
            decision,
            self._request.action_sha256,
            self._request.requested_by,
        )
        self._decision = decision

    @workflow.query
    def status(self) -> dict[str, str | None]:
        return {
            "approval_id": self._request.approval_id if self._request else None,
            "state": "RESOLVED" if self._decision else "WAITING",
            "decision": self._decision.decision if self._decision else None,
        }

    @workflow.run
    async def run(self, request: ApprovalRequest) -> dict[str, str | None]:
        validate_approval_request(request)
        self._request = request
        try:
            await workflow.wait_condition(
                lambda: self._decision is not None,
                timeout=timedelta(seconds=request.expires_in_seconds),
            )
        except asyncio.TimeoutError:
            return {"approval_id": request.approval_id, "state": "EXPIRED", "decision": None}

        assert self._decision is not None
        return {
            "approval_id": request.approval_id,
            "state": "RESOLVED",
            "decision": self._decision.decision,
            "actor_id": self._decision.actor_id,
            "action_sha256": self._decision.action_sha256,
            "reason": self._decision.reason,
        }
