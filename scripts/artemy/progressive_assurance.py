"""Advisory phase model for NEA-03.

Pure policy contract, not a collector, authorization mechanism, merge check,
approval issuer or deployment runner. Receipts MUST be independently verified
by a future trusted-main collector before using this model operationally.
There is deliberately no workflow integration or write operation here.
"""
from dataclasses import dataclass
import re

SHA = re.compile(r"^[0-9a-f]{40}$")
DIGEST = re.compile(r"^[0-9a-f]{64}$")
DEV_PROJECT = "ntbaoylcrwkowqqvzkno"
SOURCE = ("applicable_ci", "independent_review", "eligible_human_approval", "protected_rules")
DEV_ADMISSION = ("dev_migration_authorization", "dev_isolation", "rollback_plan")
PREVIEW = ("dev_schema_verified", "preview_build_provenance", "preview_protection")
SANDBOX = ("stripe_signed_delivery", "wallet_ownership", "sandbox_reconciliation", "negative_security_tests")
# Source and sandbox evidence can never constitute production approval.
PHASES = (
    ("SOURCE_REVIEW", SOURCE),
    ("DEV_ADMISSION", DEV_ADMISSION),
    ("PROTECTED_PREVIEW", PREVIEW),
    ("SANDBOX_ACCEPTANCE", SANDBOX),
)


@dataclass(frozen=True)
class Candidate:
    repository: str
    pr: int
    base: str
    head: str
    tree: str
    author: str


@dataclass(frozen=True)
class Receipt:
    kind: str
    candidate: Candidate
    evidence_digest: str
    outcome: str
    issuer: str
    environment: str
    project: str
    # For the independent human decision, the exact independently reviewed
    # packet must be identified, not just an arbitrary approval comment.
    review_packet_digest: str = ""


def identity_key(value):
    """Conservatively compare verified identity labels; never prove identity."""
    if not isinstance(value, str) or not value or value.strip() != value:
        return None
    return value.casefold()


def assess(candidate: Candidate, receipts: list[Receipt]) -> dict:
    """Classify only previously verified evidence; never authorize an action."""
    result = {"completed": [], "blocked_at": "SOURCE_REVIEW", "missing": [],
              "production": "NOT_AUTHORIZED", "authority": "ADVISORY_ONLY"}
    author = identity_key(candidate.author)
    if (candidate.repository != "neptliumtech/neptlium" or type(candidate.pr) is not int
            or candidate.pr < 1 or author is None
            or not all(isinstance(s, str) and SHA.fullmatch(s)
                       for s in (candidate.base, candidate.head, candidate.tree))):
        result["missing"] = ["invalid_candidate"]
        return result
    accepted = {}
    for phase, required in PHASES:
        missing = []
        for kind in required:
            matches = [r for r in receipts if r.kind == kind and r.candidate == candidate]
            # Reject missing and conflicting records instead of choosing an
            # arbitrary successful attempt. The collector must resolve attempts.
            if len(matches) != 1:
                missing.append(kind)
                continue
            r = matches[0]
            source = phase == "SOURCE_REVIEW"
            issuer = identity_key(r.issuer)
            if (r.outcome != "PASS" or issuer is None
                    or not isinstance(r.evidence_digest, str) or not DIGEST.fullmatch(r.evidence_digest)
                    or (r.environment, r.project) != (("SOURCE", "") if source else ("TEST", DEV_PROJECT))):
                missing.append(kind)
                continue
            if kind in ("independent_review", "eligible_human_approval") and issuer == author:
                missing.append(kind)
                continue
            if kind == "eligible_human_approval":
                review = accepted.get("independent_review")
                if (review is None or issuer == identity_key(review.issuer)
                        or r.review_packet_digest != review.evidence_digest):
                    missing.append(kind)
                    continue
            accepted[kind] = r
        if missing:
            result.update(blocked_at=phase, missing=missing)
            return result
        result["completed"].append(phase)
    result.update(blocked_at=None, missing=[])
    return result
