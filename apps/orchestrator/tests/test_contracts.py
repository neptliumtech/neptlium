import unittest

from neptlium_orchestrator.contracts import (
    ApprovalDecision,
    ApprovalRequest,
    validate_approval_decision,
    validate_approval_request,
)

DIGEST = "a" * 64


class ApprovalContractTests(unittest.TestCase):
    def request(self, **overrides):
        values = {
            "approval_id": "apr-1",
            "requested_by": "principal-requester",
            "action_type": "production.release",
            "target": "admin-production",
            "action_sha256": DIGEST,
            "expires_in_seconds": 3600,
        }
        values.update(overrides)
        return ApprovalRequest(**values)

    def test_accepts_valid_request(self):
        request = self.request()
        self.assertEqual(validate_approval_request(request), request)

    def test_rejects_unbound_or_invalid_request(self):
        cases = [
            self.request(approval_id=""),
            self.request(requested_by=""),
            self.request(action_sha256="not-a-digest"),
            self.request(expires_in_seconds=30),
            self.request(expires_in_seconds=604801),
        ]
        for request in cases:
            with self.subTest(request=request), self.assertRaises(ValueError):
                validate_approval_request(request)

    def test_accepts_decision_bound_to_exact_action_digest(self):
        decision = ApprovalDecision("approve", "principal-reviewer", DIGEST)
        self.assertEqual(
            validate_approval_decision(decision, DIGEST, "principal-requester"),
            decision,
        )

    def test_rejects_stale_action_digest(self):
        decision = ApprovalDecision("approve", "principal-reviewer", "b" * 64)
        with self.assertRaisesRegex(ValueError, "does not match"):
            validate_approval_decision(decision, DIGEST, "principal-requester")

    def test_rejects_self_approval(self):
        decision = ApprovalDecision("approve", "principal-requester", DIGEST)
        with self.assertRaisesRegex(ValueError, "self-approval"):
            validate_approval_decision(decision, DIGEST, "principal-requester")

    def test_rejection_and_change_request_require_reason(self):
        for action in ("reject", "request_changes"):
            with self.subTest(action=action), self.assertRaisesRegex(ValueError, "reason"):
                validate_approval_decision(
                    ApprovalDecision(action, "principal-reviewer", DIGEST),
                    DIGEST,
                    "principal-requester",
                )


if __name__ == "__main__":
    unittest.main()
