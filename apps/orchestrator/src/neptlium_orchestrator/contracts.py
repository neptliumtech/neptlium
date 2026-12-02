from dataclasses import dataclass
import re

_SHA256 = re.compile(r"^[a-f0-9]{64}$")
_IDENTIFIER = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
_DECISIONS = {"approve", "reject", "request_changes"}


@dataclass(frozen=True)
class ApprovalRequest:
    approval_id: str
    requested_by: str
    action_type: str
    target: str
    action_sha256: str
    expires_in_seconds: int


@dataclass(frozen=True)
class ApprovalDecision:
    decision: str
    actor_id: str
    action_sha256: str
    reason: str = ""


def validate_approval_request(request: ApprovalRequest) -> ApprovalRequest:
    for name, value in (
        ("approval_id", request.approval_id),
        ("requested_by", request.requested_by),
        ("action_type", request.action_type),
        ("target", request.target),
    ):
        if not _IDENTIFIER.fullmatch(value):
            raise ValueError(f"{name} must be a non-empty bounded identifier")
    if not _SHA256.fullmatch(request.action_sha256):
        raise ValueError("action_sha256 must be a lowercase SHA-256 digest")
    if not isinstance(request.expires_in_seconds, int) or isinstance(request.expires_in_seconds, bool) or not 60 <= request.expires_in_seconds <= 604800:
        raise ValueError("expires_in_seconds must be between 60 and 604800")
    return request


def validate_approval_decision(
    decision: ApprovalDecision,
    expected_digest: str,
    requested_by: str,
) -> ApprovalDecision:
    if decision.decision not in _DECISIONS:
        raise ValueError("unsupported approval decision")
    if not _IDENTIFIER.fullmatch(decision.actor_id):
        raise ValueError("actor_id must be a non-empty bounded identifier")
    if not _SHA256.fullmatch(decision.action_sha256):
        raise ValueError("action_sha256 must be a lowercase SHA-256 digest")
    if decision.action_sha256 != expected_digest:
        raise ValueError("approval decision does not match the current action digest")
    if decision.actor_id == requested_by:
        raise ValueError("self-approval is forbidden")
    if decision.decision in {"reject", "request_changes"} and not decision.reason.strip():
        raise ValueError("a reason is required for rejection or requested changes")
    if len(decision.reason) > 2000:
        raise ValueError("reason exceeds 2000 characters")
    return decision
