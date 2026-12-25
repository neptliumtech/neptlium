import unittest
from dataclasses import replace
from progressive_assurance import Candidate, Receipt, PHASES, DEV_PROJECT, assess

CANDIDATE = Candidate("neptliumtech/neptlium", 298, "a"*40, "b"*40, "c"*40, "author")
REVIEW_DIGEST = "d"*64


def fixtures():
    receipts = []
    for phase, kinds in PHASES:
        for kind in kinds:
            source = phase == "SOURCE_REVIEW"
            receipts.append(Receipt(kind, CANDIDATE, REVIEW_DIGEST if kind == "independent_review" else "e"*64,
                                    "PASS", kind + "-issuer", "SOURCE" if source else "TEST",
                                    "" if source else DEV_PROJECT,
                                    REVIEW_DIGEST if kind == "eligible_human_approval" else ""))
    return receipts


class ProgressiveAssuranceTests(unittest.TestCase):
    def test_source_does_not_require_yet_unperformed_dev_or_sandbox(self):
        result = assess(CANDIDATE, fixtures()[:4])
        self.assertEqual(result["completed"], ["SOURCE_REVIEW"])
        self.assertEqual(result["blocked_at"], "DEV_ADMISSION")
        self.assertEqual(result["production"], "NOT_AUTHORIZED")

    def test_missing_human_approval_blocks_even_with_all_runtime_evidence(self):
        result = assess(CANDIDATE, [r for r in fixtures() if r.kind != "eligible_human_approval"])
        self.assertEqual(result["blocked_at"], "SOURCE_REVIEW")
        self.assertIn("eligible_human_approval", result["missing"])

    def test_wrong_approval_digest_and_self_approval_block(self):
        for change in ({"review_packet_digest": "f"*64}, {"issuer": "author"},
                       {"issuer": "independent_review-issuer"}):
            receipts = [replace(r, **change) if r.kind == "eligible_human_approval" else r for r in fixtures()]
            self.assertIn("eligible_human_approval", assess(CANDIDATE, receipts)["missing"])

    def test_case_variant_issuer_cannot_establish_independence(self):
        for kind, issuer in (
            ("independent_review", "AUTHOR"),
            ("eligible_human_approval", "AUTHOR"),
            ("eligible_human_approval", "INDEPENDENT_REVIEW-ISSUER"),
        ):
            with self.subTest(kind=kind, issuer=issuer):
                receipts = [replace(r, issuer=issuer) if r.kind == kind else r for r in fixtures()]
                result = assess(CANDIDATE, receipts)
                self.assertEqual(result["blocked_at"], "SOURCE_REVIEW")
                self.assertIn(kind, result["missing"])

    def test_malformed_identity_is_not_evidence_of_independence(self):
        for issuer in (" ", " author", "author ", 1, None):
            with self.subTest(issuer=issuer):
                receipts = [replace(r, issuer=issuer) if r.kind == "eligible_human_approval" else r for r in fixtures()]
                self.assertIn("eligible_human_approval", assess(CANDIDATE, receipts)["missing"])
        for author in (" ", " author", 1, None):
            with self.subTest(author=author):
                candidate = replace(CANDIDATE, author=author)
                receipts = [replace(r, candidate=candidate) for r in fixtures()]
                self.assertEqual(assess(candidate, receipts)["missing"], ["invalid_candidate"])

    def test_exact_source_identity_changes_invalidate_every_receipt(self):
        for change in ({"base": "f"*40}, {"head": "f"*40}, {"tree": "f"*40}, {"pr": 299}):
            self.assertEqual(assess(replace(CANDIDATE, **change), fixtures())["completed"], [])

    def test_failed_duplicate_or_wrong_environment_cannot_satisfy(self):
        for change in ({"outcome": "FAIL"}, {"project": "production"}, {"environment": "LIVE"},
                       {"evidence_digest": "not-a-digest"}):
            receipts = [replace(r, **change) if r.kind == "dev_isolation" else r for r in fixtures()]
            self.assertIn("dev_isolation", assess(CANDIDATE, receipts)["missing"])
        receipts = fixtures()
        receipts.append(replace(receipts[0], outcome="FAIL"))
        self.assertIn("applicable_ci", assess(CANDIDATE, receipts)["missing"])

    def test_dev_admission_does_not_require_a_future_preview(self):
        receipts = fixtures()[:7]
        self.assertEqual(assess(CANDIDATE, receipts)["completed"], ["SOURCE_REVIEW", "DEV_ADMISSION"])
        self.assertEqual(assess(CANDIDATE, receipts)["blocked_at"], "PROTECTED_PREVIEW")

    def test_missing_stripe_delivery_blocks_sandbox_not_source(self):
        result = assess(CANDIDATE, [r for r in fixtures() if r.kind != "stripe_signed_delivery"])
        self.assertEqual(result["blocked_at"], "SANDBOX_ACCEPTANCE")
        self.assertEqual(len(result["completed"]), 3)

    def test_even_complete_sandbox_never_authorizes_production(self):
        result = assess(CANDIDATE, fixtures())
        self.assertIsNone(result["blocked_at"])
        self.assertEqual(result["authority"], "ADVISORY_ONLY")
        self.assertEqual(result["production"], "NOT_AUTHORIZED")


if __name__ == "__main__":
    unittest.main()
