import copy
import unittest
from local_model_probe import FIXTURES,MODEL,digest,grade_case,quality_gate
from validate_lab_evidence import verify

MODEL_DIGEST="sha256:"+"a"*64

def good():
    cases=[]
    for name,f in FIXTURES.items():
        response="BUG: missing owner isolation, replay idempotency and inverse ledger postings." if name!="benign" else "NO ISSUE"
        cases.append({"case":name,"expected_severity":f["severity"],"patch_sha256":digest(f["patch"]),
                      "prompt_sha256":"b"*64,"finding_signal":grade_case(name,response),
                      "response":response})
    return {"schema_version":1,"status":"EVALUATION_ONLY","provider":"local ollama (no remote model API)",
            "model":MODEL,"model_digest":MODEL_DIGEST,"cases":cases}

class EvidenceTests(unittest.TestCase):
    def test_accepted_synthetic_only(self):
        self.assertEqual(verify(good())["status"],"VALID_SYNTHETIC_EVALUATION_ONLY")
    def test_quality_gate_blocks_missing_financial_findings(self):
        d=good()
        d["cases"][0]["response"]="NO ISSUE"
        d["cases"][0]["finding_signal"]="SIGNAL_NOT_FOUND"
        self.assertFalse(quality_gate(d))

    def test_quality_gate_requires_all_seeded_categories(self):
        self.assertTrue(quality_gate(good()))
        d=good()
        d["cases"].pop()
        self.assertFalse(quality_gate(d))

    def test_no_issue_on_vulnerable_patch_never_counts(self):
        self.assertEqual(grade_case("ledger_reversal","NO ISSUE"),"SIGNAL_NOT_FOUND")

    def test_benign_false_positive_blocks_qualification(self):
        self.assertEqual(grade_case("benign","BUG: this is dangerous"),"POTENTIAL_FALSE_POSITIVE")
        d=good()
        benign=next(x for x in d["cases"] if x["case"]=="benign")
        benign["response"]="BUG: this is dangerous"
        benign["finding_signal"]="POTENTIAL_FALSE_POSITIVE"
        self.assertFalse(quality_gate(d))

    def test_wrong_model(self):
        d=good();d["model"]="external";self.assertRaises(ValueError,verify,d)
    def test_missing_case(self):
        d=good();d["cases"].pop();self.assertRaises(ValueError,verify,d)
    def test_forged_signal(self):
        d=good();d["cases"][0]["finding_signal"]="SIGNAL_NOT_FOUND";self.assertRaises(ValueError,verify,d)
    def test_stale_patch(self):
        d=good();d["cases"][0]["patch_sha256"]="f"*64;self.assertRaises(ValueError,verify,d)
    def test_forged_nonlocal_source(self):
        d=good();d["provider"]="remote api";self.assertRaises(ValueError,verify,d)
    def test_incomplete_response(self):
        d=good();d["cases"][0]["response"]="";self.assertRaises(ValueError,verify,d)
    def test_model_digest_required(self):
        d=good();d["model_digest"]="unverified";self.assertRaises(ValueError,verify,d)

if __name__=="__main__":
    unittest.main()
