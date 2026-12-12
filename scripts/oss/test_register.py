"""Synthetic negative cases: rejected inputs are not certification evidence."""
import copy
import importlib.util
import json
import pathlib
import unittest

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("oss_register", HERE / "validate_register.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class TestRegister(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.good = json.loads(mod.REGISTER.read_text(encoding="utf-8"))

    def reject(self, change):
        candidate = copy.deepcopy(self.good)
        change(candidate)
        with self.assertRaises(mod.Invalid):
            mod.validate(candidate)

    def test_valid_register(self):
        self.assertEqual(mod.validate(self.good), 44)

    def test_incomplete_inventory(self):
        self.reject(lambda d: d["entries"].pop())

    def test_duplicate_entry(self):
        self.reject(lambda d: d["entries"][2].update(
            name=d["entries"][1]["name"]))

    def test_bad_source_revision(self):
        self.reject(lambda d: d["entries"][1].update(source_revision="main"))

    def test_forged_license_clearance(self):
        self.reject(lambda d: d["entries"][1].update(license_clearance="APPROVED"))

    def test_false_independent_review(self):
        self.reject(lambda d: d["entries"][1].update(independent_review="PASS"))

    def test_false_deployment_status(self):
        self.reject(lambda d: d["entries"][1].update(deployment_status="DEPLOYED"))

    def test_wrong_repo(self):
        self.reject(lambda d: d["entries"][2].update(repository="file:///etc/passwd"))

    def test_score_out_of_range(self):
        self.reject(lambda d: d["entries"][1].update(provisional_score=101))

    def test_inconsistent_weights(self):
        self.reject(lambda d: d["weights"].update(operating_cost=100))

    def test_unexpected_schema_key(self):
        self.reject(lambda d: d["entries"][1].update(certified=True))

    def test_wrong_baseline(self):
        self.reject(lambda d: d["baseline"].update(sha="invalid"))

    def test_duplicated_repository(self):
        self.reject(lambda d: d["entries"][2].update(
            repository=d["entries"][1]["repository"]))

if __name__ == "__main__":
    unittest.main()
