import hashlib
import unittest
import treasury_publication as pub

class TreasuryPublicationTests(unittest.TestCase):
    def setUp(self):
        self.patch = b"synthetic validated patch"
        self.binding = dict(repository=pub.REPOSITORY, target=pub.TARGET, pr=322,
                            head="a"*40, main="b"*40, tree="c"*40,
                            digest=hashlib.sha256(self.patch).hexdigest(), run="1", attempt="1")
        self.approval = self.binding.copy()
        self.live = {k:self.binding[k] for k in ("repository","target","pr","head","main")}
        self.live["state"] = "open"

    def execute(self):
        return pub.authorize(self.binding, self.approval, self.live, self.patch, "c"*40)

    def test_valid_two_parents(self):
        result = self.execute()
        self.assertEqual(result["parents"], ["a"*40, "b"*40])
        self.assertEqual(result["expected_head"], "a"*40)
        self.assertEqual(result["tree"], "c"*40)
        self.assertEqual(result["ref"], "refs/heads/"+pub.TARGET)

    def test_stale_head(self):
        self.live["head"] = "d"*40
        with self.assertRaises(ValueError): self.execute()

    def test_stale_main(self):
        self.live["main"] = "d"*40
        with self.assertRaises(ValueError): self.execute()

    def test_closed_pr(self):
        self.live["state"] = "closed"
        with self.assertRaises(ValueError): self.execute()

    def test_foreign_target(self):
        self.binding["target"] = "main"
        self.approval = self.binding.copy()
        self.live["target"] = "main"
        with self.assertRaises(ValueError): self.execute()

    def test_substituted_patch(self):
        self.patch = b"substituted"
        with self.assertRaises(ValueError): self.execute()

    def test_substituted_tree(self):
        self.binding["tree"] = "d"*40
        self.approval = self.binding.copy()
        with self.assertRaises(ValueError): self.execute()

    def test_missing_approval(self):
        self.approval = {}
        with self.assertRaises(ValueError): self.execute()

    def test_wrong_approval_attempt(self):
        self.approval["attempt"] = "2"
        with self.assertRaises(ValueError): self.execute()

    def test_wrong_approval_run(self):
        self.approval["run"] = "2"
        with self.assertRaises(ValueError): self.execute()

    def test_invalid_sha(self):
        self.binding["head"] = "invalid"
        with self.assertRaises(ValueError): self.execute()

    def test_extra_binding_field(self):
        self.binding["unexpected"] = True
        with self.assertRaises(ValueError): self.execute()

if __name__ == "__main__":
    unittest.main()
