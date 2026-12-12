"""Fixture-only negative tests for the experimental Artemis evidence manifest."""
import copy
import hashlib
import importlib.util
import json
import pathlib
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("evidence", HERE / "evidence.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
SHA = "a" * 40

class TestLabEvidence(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        data = {
            "gitleaks-canary.json": [{"RuleID": "neptlium-synthetic-canary"}],
            "syft.cdx.json": {"bomFormat": "CycloneDX", "components": [{"name": "fixture"}]},
            "trivy.json": {"SchemaVersion": 2, "Results": []},
        }
        arts = []
        for name, value in data.items():
            raw = json.dumps(value, sort_keys=True).encode()
            (self.root / name).write_bytes(raw)
            arts.append({"path": name, "size": len(raw),
                         "sha256": hashlib.sha256(raw).hexdigest()})
        self.good = {
            "repository": "neptliumtech/neptlium",
            "candidate_sha": SHA, "checkout_sha": SHA,
            "scope": "synthetic-offline-lab", "environment": "tempfile-test",
            "limitations": ["Fixtures prove only synthetic test behavior"],
            "tools": [{"name": x, "version": "test", "release_digest": "b" * 64}
                      for x in ["gitleaks", "syft", "trivy"]],
            "checks": {x: {"status": "PASS", "exit_code": 1 if x == "gitleaks_canary" else 0}
                       for x in mod.EXPECTED_CHECKS},
            "artifacts": arts,
        }

    def bad(self, change):
        value = copy.deepcopy(self.good)
        change(value)
        with self.assertRaises(mod.Blocked):
            mod.validate(value, self.root, SHA)

    def test_valid(self):
        self.assertEqual(mod.validate(self.good, self.root, SHA), 3)

    def test_reject_stale_revision(self):
        self.bad(lambda v: v.update(candidate_sha="c" * 40))

    def test_reject_checkout_mismatch(self):
        self.bad(lambda v: v.update(checkout_sha="c" * 40))

    def test_reject_false_pass(self):
        self.bad(lambda v: v["checks"]["gitleaks_canary"].update(exit_code=0))

    def test_reject_missing_check(self):
        self.bad(lambda v: v["checks"].pop("syft_sbom"))

    def test_reject_failed_check(self):
        self.bad(lambda v: v["checks"]["syft_sbom"].update(status="FAIL"))

    def test_reject_unauthorized_extra_check(self):
        self.bad(lambda v: v["checks"].update(fake={"status":"PASS", "exit_code":0}))

    def test_reject_missing_artifact(self):
        self.bad(lambda v: v["artifacts"].pop())

    def test_reject_tampered_digest(self):
        self.bad(lambda v: v["artifacts"][0].update(sha256="0" * 64))

    def test_reject_wrong_artifact_size(self):
        self.bad(lambda v: v["artifacts"][0].update(size=1))

    def test_reject_tampered_bytes(self):
        (self.root / "syft.cdx.json").write_text('{"bomFormat":"CycloneDX","components":[]}')
        with self.assertRaises(mod.Blocked):
            mod.validate(self.good, self.root, SHA)

    def test_reject_path_traversal(self):
        self.bad(lambda v: v["artifacts"][0].update(path="../secret"))

    def test_reject_missing_limitations(self):
        self.bad(lambda v: v.update(limitations=[]))

    def test_reject_unknown_tool(self):
        self.bad(lambda v: v["tools"][0].update(name="unknown"))

    def test_reject_empty_sbom(self):
        raw = json.dumps({"bomFormat":"CycloneDX","components":[]}).encode()
        (self.root / "syft.cdx.json").write_bytes(raw)
        self.good["artifacts"][1]["size"] = len(raw)
        self.good["artifacts"][1]["sha256"] = hashlib.sha256(raw).hexdigest()
        with self.assertRaises(mod.Blocked):
            mod.validate(self.good, self.root, SHA)

if __name__ == "__main__":
    unittest.main()
