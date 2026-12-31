"""Synthetic positive and negative tests for Artemis foundation fail-closed inventory."""
from __future__ import annotations

import copy
import json
import unittest

from validate_foundation import REGISTER, ROOT, ContractError, validate_document


class TestArtemisFoundation(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.good = json.loads(REGISTER.read_text(encoding="utf-8"))

    def rejected(self, document) -> None:
        with self.assertRaises(ContractError):
            validate_document(document, ROOT)

    def test_valid_foundation_inventory(self) -> None:
        self.assertEqual(validate_document(self.good, ROOT), 7)

    def test_missing_evidence_anchor_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["sources"] = []
        self.rejected(candidate)

    def test_incomplete_domain_inventory_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"].pop()
        self.rejected(candidate)

    def test_duplicate_domain_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][1]["id"] = candidate["domains"][0]["id"]
        self.rejected(candidate)

    def test_wrong_source_revision_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["baseline"]["sha"] = "not-a-commit"
        self.rejected(candidate)

    def test_wrong_repository_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["baseline"]["repository"] = "another/repository"
        self.rejected(candidate)

    def test_false_certification_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["assurance_state"] = "ACCEPTED"
        self.rejected(candidate)

    def test_missing_gaps_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["gaps"] = []
        self.rejected(candidate)

    def test_missing_source_file_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["sources"][0] = "not/a/real/file.ts"
        self.rejected(candidate)

    def test_path_traversal_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["sources"][0] = "../outside.txt"
        self.rejected(candidate)

    def test_unexpected_field_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["certified"] = True
        self.rejected(candidate)

    def test_duplicate_source_rejected(self) -> None:
        candidate = copy.deepcopy(self.good)
        candidate["domains"][0]["sources"].append(candidate["domains"][0]["sources"][0])
        self.rejected(candidate)


if __name__ == "__main__":
    unittest.main()
