"""Synthetic positive/negative governor proof; never mutates GitHub settings."""
import copy
import importlib.util
import json
import pathlib
import unittest

ROOT=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("preflight", ROOT/"protection_preflight.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
GOOD=json.loads(module.PATH.read_text(encoding="utf-8"))

def valid_rules():
    return [{"enforcement":"active","target":"branch",
             "conditions":{"ref_name":{"include":["refs/heads/main"]}},
             "rules":[
               {"type":"pull_request","parameters":{
                 "required_approving_review_count":1,
                 "require_code_owner_review":True,
                 "dismiss_stale_reviews_on_push":True,
                 "require_last_push_approval":True}},
               {"type":"required_status_checks","parameters":{
                 "required_status_checks":[{"context":v} for v in module.EXPECTED_CHECKS]}}]}]

class ProtectionContract(unittest.TestCase):
    def bad(self,mutate):
        data=copy.deepcopy(GOOD)
        mutate(data)
        with self.assertRaises(module.Blocked):
            module.verify_proposal(data)

    def test_proposal_is_explicitly_nonactivated(self):
        self.assertIn("BLOCKED",module.verify_proposal(GOOD))

    def test_reject_false_active_claim(self):
        self.bad(lambda x:x.update(status="ACTIVATED"))

    def test_reject_invented_owner(self):
        self.bad(lambda x:x.update(owner_identity="neptliumlabs"))

    def test_reject_false_codex_activation(self):
        self.bad(lambda x:x.update(codex_automatic_review="ENABLED"))

    def test_reject_missing_required_check(self):
        self.bad(lambda x:x["required_status_checks"].pop())

    def test_reject_missing_codeowner_policy(self):
        self.bad(lambda x:x["review"].update(require_code_owner_review=False))

    def test_reject_stale_reviews_allowed(self):
        self.bad(lambda x:x["review"].update(dismiss_stale_reviews_on_push=False))

    def test_reject_missing_last_pusher_approval(self):
        self.bad(lambda x:x["review"].update(require_last_push_approval=False))

    def test_reject_missing_sensitive_path(self):
        self.bad(lambda x:x["owner_patterns"].pop())

    def test_reject_ruleset_deletion(self):
        self.bad(lambda x:x.update(preserve_rulesets=[]))

    def test_observed_current_rules_only_are_blocked(self):
        rules=[{"enforcement":"active","target":"branch",
                "conditions":{"ref_name":{"include":["refs/heads/main"]}},
                "rules":[{"type":"deletion"}]}]
        result=module.verify_live(GOOD,rules,False,False,False)
        self.assertEqual(result["status"],"BLOCKED")
        self.assertIn("REQUIRED_HUMAN_APPROVAL_RULE_MISSING",result["reasons"])
        self.assertIn("REQUIRED_CHECK_RULE_MISSING",result["reasons"])

    def test_rules_without_human_identity_are_blocked(self):
        result=module.verify_live(GOOD,valid_rules(),True,True,False)
        self.assertEqual(result["status"],"BLOCKED")
        self.assertEqual(result["reasons"],["INDEPENDENT_HUMAN_UNVERIFIED"])

    def test_rules_with_codex_missing_are_blocked(self):
        result=module.verify_live(GOOD,valid_rules(),True,False,True)
        self.assertEqual(result["status"],"BLOCKED")
        self.assertEqual(result["reasons"],["CODEX_INTEGRATION_UNVERIFIED"])

    def test_complete_synthetic_installation_state_is_only_verifiable(self):
        result=module.verify_live(GOOD,valid_rules(),True,True,True)
        self.assertEqual(result["status"],"POLICY_CONFIGURATION_VERIFIABLE")
        self.assertEqual(result["reasons"],[])

if __name__=="__main__":
    unittest.main()
