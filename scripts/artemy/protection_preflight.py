"""Artemy owner-approval preflight: validates a proposal, never modifies settings.

Reads a machine-readable unapproved protection blueprint. This script cannot
install a GitHub ruleset, designate a natural person, or certify a production merge.
"""
from __future__ import annotations

import json
import pathlib
import sys
from typing import Any

ROOT=pathlib.Path(__file__).resolve().parents[2]
PATH=ROOT/"docs/engineering/artemy/protection-blueprint.json"
EXPECTED_CHECKS={
 "retired-auth-contract","validate-stripe-ingress","validate-app",
 "validate-canonical-balances","validate-admin","validate-web",
 "validate-profile-authority","validate-legacy-browser-authority",
 "validate-product-family","CodeQL (actions)",
 "CodeQL (javascript-typescript)","CodeQL (python)",
}
SENSITIVE_PATTERNS={
 "/.github/**","/AGENTS.md","/apps/api/**","/apps/treasury/**",
 "/apps/pay/**","/apps/admin/**","/apps/app/**","/supabase/**",
 "/packages/**","/scripts/**","/docs/financial/**",
}

class Blocked(ValueError):
    pass

def require(ok: bool, why: str) -> None:
    if not ok: raise Blocked(why)

def verify_proposal(data: Any) -> str:
    require(type(data) is dict and data.get("schema_version")==1, "invalid schema")
    require(data.get("repository")=="neptliumtech/neptlium", "wrong repository")
    require(data.get("branch")=="refs/heads/main", "wrong branch")
    require(data.get("status")=="PROPOSED_NOT_APPLIED", "unsupported activation claim")
    require(data.get("owner_identity")=="BLOCKED_NEEDS_INDEPENDENT_HUMAN",
            "unverified owner must not be accepted")
    require(data.get("codex_automatic_review")=="BLOCKED_NEEDS_VERIFIED_GITHUB_APP",
            "unverified Codex activation")
    require(data.get("safety")=="NO_RULESET_OR_REVIEWER_PERMISSION_MUTATION_AUTORIZED_BY_THIS_PROPOSAL",
            "unapproved governance change")
    require(set(data.get("preserve_rulesets",[]))=={25513250,25505655},
            "existing governance rules must be retained")
    checks=data.get("required_status_checks")
    require(type(checks) is list and len(checks)==len(EXPECTED_CHECKS)
            and set(checks)==EXPECTED_CHECKS, "missing or unexpected checks")
    review=data.get("review")
    require(type(review) is dict, "missing review policy")
    require(type(review.get("required_approving_review_count")) is int
            and review["required_approving_review_count"]>=1, "no human signoff")
    for key in ("require_code_owner_review","dismiss_stale_reviews_on_push",
                "require_last_push_approval","required_conversation_resolution"):
        require(review.get(key) is True, "missing mandatory review rule: "+key)
    patterns=data.get("owner_patterns")
    require(type(patterns) is list and len(patterns)==len(SENSITIVE_PATTERNS)
            and set(patterns)==SENSITIVE_PATTERNS, "incomplete sensitive ownership")
    evidence=data.get("required_evidence")
    require(type(evidence) is list and len(evidence)>=6
            and all(type(item) is str and item.strip() for item in evidence),
            "missing evidence inventory")
    return "BLOCKED: proposed policy structurally validated; independent owner and enforced rules remain unverified"

def verify_live(blueprint: dict, rules: list[dict], codeowners_exists: bool,
                codex_verified: bool, independent_human_verified: bool) -> dict:
    """Fail-closed status. Simulation-friendly; no GitHub write API used."""
    verify_proposal(blueprint)
    reasons=[]
    if not codeowners_exists: reasons.append("CODEOWNERS_NOT_INSTALLED")
    if not codex_verified: reasons.append("CODEX_INTEGRATION_UNVERIFIED")
    if not independent_human_verified: reasons.append("INDEPENDENT_HUMAN_UNVERIFIED")
    approvals=False
    checks=False
    for item in rules:
        if item.get("enforcement")!="active" or item.get("target")!="branch":
            continue
        patterns=item.get("conditions",{}).get("ref_name",{}).get("include",[])
        if not isinstance(patterns,list) or not {"refs/heads/main","~DEFAULT_BRANCH"}.intersection(patterns):
            continue
        for rule in item.get("rules",[]):
            params=rule.get("parameters",{})
            if rule.get("type")=="pull_request":
                target=blueprint["review"]
                approvals=approvals or (
                    all(params.get(k)==target[k] for k in (
                        "required_approving_review_count","require_code_owner_review",
                        "dismiss_stale_reviews_on_push","require_last_push_approval"))
                    and params.get("required_approving_review_count",0)>=1
                )
            elif rule.get("type")=="required_status_checks":
                current={x.get("context") for x in params.get("required_status_checks",[])
                         if type(x) is dict}
                checks=checks or EXPECTED_CHECKS.issubset(current)
    if not approvals: reasons.append("REQUIRED_HUMAN_APPROVAL_RULE_MISSING")
    if not checks: reasons.append("REQUIRED_CHECK_RULE_MISSING")
    # This is NOT final PR acceptance: only an installation preflight.
    return {"status":"BLOCKED" if reasons else "POLICY_CONFIGURATION_VERIFIABLE",
            "reasons":reasons,"approval_enforced":approvals,"required_checks_enforced":checks}

def main()->int:
    try:
        data=json.loads(PATH.read_text(encoding="utf-8"))
        print(verify_proposal(data))
        # The repo candidate must never certify live settings from this file.
        print(json.dumps(verify_live(data, [], False, False, False),sort_keys=True))
        return 0
    except (OSError,ValueError,TypeError) as error:
        print("FAIL: malformed governance proposal:",type(error).__name__)
        return 1

if __name__=="__main__":
    sys.exit(main())
