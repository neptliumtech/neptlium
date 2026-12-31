"""Synthetic adversarial tests; never a real PR review or approval."""
import copy
import unittest

import review_queue as queue

BASE, HEAD, OTHER = ("a" * 40, "b" * 40, "c" * 40)


class API:
    def __init__(self):
        self.pr = {"number": 42, "state": "open", "merged": False, "draft": False,
                   "changed_files": 2,
                   "base": {"ref": "main", "sha": BASE, "repo": {"full_name": queue.REPO}},
                   "head": {"sha": HEAD, "repo": {"full_name": queue.REPO}}}
        self.comparison = {"status": "ahead", "base_commit": {"sha": BASE},
                           "merge_base_commit": {"sha": BASE}, "behind_by": 0, "ahead_by": 1}
        self.statuses = []
        self.main = BASE
        self.reads = 0
        self.moved_head = False
        self.listing = [{"number": 42}]

    def get(self, path):
        if path.endswith("/git/ref/heads/main"):
            return {"object": {"sha": self.main}}
        if path.endswith("/pulls/42"):
            self.reads += 1
            pr = copy.deepcopy(self.pr)
            if self.moved_head and self.reads > 1:
                pr["head"]["sha"] = OTHER
            return pr
        if "/compare/" in path:
            return self.comparison
        if "/pulls?" in path:
            return self.listing
        raise AssertionError("unexpected path")

    def pages(self, path):
        if path.endswith("/commits/" + HEAD + "/statuses"):
            return self.statuses
        raise AssertionError("unexpected path")


class QueueTest(unittest.TestCase):
    def setUp(self):
        self.api = API()

    def inspect(self):
        return queue.inspect(self.api, 42, BASE)

    def held(self):
        result = self.inspect()
        self.assertEqual(result["disposition"], "HOLD")
        self.assertNotIn("manual_inputs", result)

    def test_exact_manual_inputs_only(self):
        result = self.inspect()
        self.assertEqual(result["disposition"], "OPERATOR_CHECK_REQUIRED")
        self.assertEqual(result["manual_inputs"], {
            "task": "independent-review", "review_pr": "42", "review_head": HEAD,
            "review_base": BASE, "review_mode": "open", "review_merge": ""})
        self.assertNotIn("approval", result)

    def test_draft(self):
        self.api.pr["draft"] = True
        self.held()

    def test_closed(self):
        self.api.pr["state"] = "closed"
        self.held()

    def test_stale_base(self):
        self.api.pr["base"]["sha"] = OTHER
        self.held()

    def test_fork(self):
        self.api.pr["head"]["repo"]["full_name"] = "other/repository"
        with self.assertRaises(ValueError):
            self.inspect()

    def test_non_main(self):
        self.api.pr["base"]["ref"] = "other"
        with self.assertRaises(ValueError):
            self.inspect()

    def test_wrong_number(self):
        self.api.pr["number"] = 43
        with self.assertRaises(ValueError):
            self.inspect()

    def test_malformed_sha(self):
        self.api.pr["head"]["sha"] = "refs/heads/main"
        with self.assertRaises(ValueError):
            self.inspect()

    def test_changed_file_limit(self):
        self.api.pr["changed_files"] = 41
        self.held()

    def test_empty_change(self):
        self.api.pr["changed_files"] = 0
        self.held()

    def test_diverged(self):
        self.api.comparison["merge_base_commit"]["sha"] = OTHER
        self.held()

    def test_status_presence_never_approves_or_retries(self):
        for state in ("success", "failure", "pending", "error", "unknown"):
            with self.subTest(state=state):
                self.api.statuses = [{"context": queue.STATUS_CONTEXT, "state": state}]
                self.held()

    def test_case_variant_status_holds(self):
        for context in ("NEA-01/independent-review", "nea-01/INDEPENDENT-REVIEW"):
            with self.subTest(context=context):
                self.api.statuses = [{"context": context, "state": "pending"}]
                self.held()

    def test_unrelated_status_not_a_review(self):
        self.api.statuses = [{"context": "CI", "state": "success"}]
        self.assertEqual(self.inspect()["disposition"], "OPERATOR_CHECK_REQUIRED")

    def test_malformed_statuses(self):
        self.api.statuses = [{}]
        with self.assertRaises(ValueError):
            self.inspect()

    def test_blank_status_context_held_by_collector(self):
        for context in ("", " ", "\t\n"):
            with self.subTest(context=context):
                self.api.statuses = [{"context": context, "state": "pending"}]
                result = queue.collect(self.api)["review_queue"][0]
                self.assertEqual(result["disposition"], "HOLD")
                self.assertNotIn("manual_inputs", result)

    def test_moving_head(self):
        self.api.moved_head = True
        self.held()

    def test_moving_main(self):
        self.api.main = OTHER
        self.held()

    def test_unknown_candidate_shape_held_by_collector(self):
        self.api.pr["draft"] = "false"
        r = queue.collect(self.api)
        self.assertEqual(r["review_queue"][0]["disposition"], "HOLD")
        self.assertNotIn("manual_inputs", r["review_queue"][0])

    def test_stale_workflow_revision(self):
        with self.assertRaises(ValueError):
            queue.collect(self.api, expected_main=OTHER)

    def test_duplicate_pr_listing_fails_closed(self):
        self.api.listing *= 2
        with self.assertRaises(ValueError):
            queue.collect(self.api)

    def test_no_raw_pr_text_or_status_links(self):
        self.api.pr["title"] = "UNTRUSTED"
        self.api.statuses = [{"context": "CI", "target_url": "UNTRUSTED"}]
        rendered = queue.render(queue.collect(self.api))
        self.assertNotIn("UNTRUSTED", rendered)
        self.assertIn("No review was dispatched", rendered)


if __name__ == "__main__":
    unittest.main()
