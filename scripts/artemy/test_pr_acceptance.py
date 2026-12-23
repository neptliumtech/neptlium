"""Adversarial policy tests. Synthetic GitHub evidence only, never real approval."""
from __future__ import annotations
import base64
import hashlib
import importlib.util
import pathlib
import unittest
import urllib.error

SPEC = importlib.util.spec_from_file_location(
    "artemy", pathlib.Path(__file__).with_name("pr_acceptance.py"))
artemy = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(artemy)
HEAD = "a" * 40
BASE = "b" * 40
OWNER = "reviewer-verified"
CODEX = "codex-review-bot"

def case(paths=("apps/web/src/page.tsx",), head=HEAD):
    return {"repository":artemy.REPO,"pr":42,"base_sha":BASE,"head_sha":head,
            "paths":list(paths),"draft":False,"author":"author",
            "checks":[{"name":name,"status":"completed","conclusion":"success",
                       "head_sha":head,"app_slug":"github-actions","app_id":artemy.ACTIONS_APP_ID,"attempt_verified":True,
                       "verified_workflow":artemy.TRUSTED_CHECK_WORKFLOWS[name],"definition_verified":True,
                       "url":"https://github.com/example"}
                      for name in artemy.CHECKS],
            "reviews":[{"login":CODEX,"state":"APPROVED","commit_id":head,"type":"Bot"},
                       {"login":OWNER,"state":"APPROVED","commit_id":head,"type":"User","authority_verified":True}],
            "effective_review_decision":"APPROVED","base_codeowners":{path:[OWNER] for path in paths},
            "codex_comments":[]}

def policy():
    return {"codex_login":CODEX,"sensitive_owner_logins":[OWNER],
            "required_reviews_enforced":True,"required_checks_enforced":True,
            "codeowner_reviews_enforced":True,"codeowners_present":True}

class ArtemyAcceptanceTests(unittest.TestCase):
    def test_routine_complete(self):
        result=artemy.assess(case(),policy())
        self.assertFalse(result["sensitive"])
        self.assertEqual(result["disposition"],"CHECKS SATISFIED")

    def test_routine_requires_effective_stale_approval_dismissal(self):
        p = policy()
        p["required_reviews_enforced"] = False
        self.assertEqual(artemy.assess(case(), p)["disposition"], "BLOCKED")

    def test_changed_or_unverified_workflow_is_inconclusive(self):
        candidate = case()
        candidate["checks"][0]["definition_verified"] = False
        result = artemy.assess(candidate, policy())
        self.assertEqual(result["checks"][artemy.CHECKS[0]], "INCONCLUSIVE")
        self.assertEqual(result["disposition"], "BLOCKED")

    def test_workflow_contents_must_match_both_trusted_revisions(self):
        path = ".github/workflows/ci.yml"
        source = pathlib.Path(path).read_bytes()
        same = hashlib.sha1(b"blob " + str(len(source)).encode() + b"\0" + source,
                            usedforsecurity=False).hexdigest()

        class Repo:
            def __init__(self, head):
                self.head = head
            def get(self, request):
                return {"type": "file", "path": path, "sha": same if request.endswith(BASE) else self.head}

        self.assertTrue(artemy.workflow_definition_verified(Repo(same), "/repos/repo", path, BASE, HEAD, []))
        self.assertFalse(artemy.workflow_definition_verified(Repo(HEAD), "/repos/repo", path, BASE, HEAD, []))
        self.assertFalse(artemy.workflow_definition_verified(Repo(same), "/repos/repo", path, BASE, HEAD, [path]))

    def test_effective_main_rules_not_repo_ruleset_includes(self):
        class Repo:
            def __init__(self, dismissed):
                self.dismissed = dismissed
            def pages(self, path):
                assert path == "/repos/" + artemy.REPO + "/rules/branches/main"
                checks = [{"context": name, "integration_id": artemy.ACTIONS_APP_ID} for name in artemy.CHECKS]
                return [{"type": "pull_request", "parameters": {"required_approving_review_count": 1,
                         "dismiss_stale_reviews_on_push": self.dismissed}},
                        {"type": "required_status_checks", "parameters": {"required_status_checks": checks}}]
            def get(self, path):
                return {"type": "file", "size": 42}

        self.assertTrue(artemy.protected_review_policy(Repo(True))["required_reviews_enforced"])
        self.assertFalse(artemy.protected_review_policy(Repo(False))["required_reviews_enforced"])
        self.assertTrue(artemy.protected_review_policy(Repo(True))["required_checks_enforced"])

    def test_rename_preserves_old_sensitive_path_and_requires_previous_name(self):
        renamed = {"filename": "apps/web/safe.sql", "status": "renamed",
                   "previous_filename": "supabase/migrations/001.sql"}
        self.assertTrue(artemy.classification(artemy.changed_paths([renamed]))[0])
        del renamed["previous_filename"]
        with self.assertRaises(ValueError):
            artemy.changed_paths([renamed])

    def test_effective_checks_require_github_actions_integration(self):
        class Repo:
            def __init__(self, integration):
                self.integration = integration
            def pages(self, path):
                return [{"type": "required_status_checks", "parameters": {"required_status_checks":
                         [{"context": name, **self.integration} for name in artemy.CHECKS]}}]
        for integration in ({}, {"integration_id": 42}, {"integration_id": None}):
            self.assertFalse(artemy.protected_review_policy(Repo(integration))["required_checks_enforced"])
        self.assertTrue(artemy.protected_review_policy(
            Repo({"integration_id": artemy.ACTIONS_APP_ID}))["required_checks_enforced"])

    def test_base_codeowners_uses_precedence_paths_and_eligible_approver(self):
        content = b"* @other\n/supabase/ @reviewer-verified\n/supabase/private.sql @organization/team\n"
        class Repo:
            def get(self, path):
                self.path = path
                return {"type":"file", "path":".github/CODEOWNERS", "size":len(content),
                        "encoding":"base64", "content":base64.b64encode(content).decode()}
        api = Repo()
        paths = ["supabase/public.sql", "supabase/private.sql"]
        covered = artemy.base_codeowners(api, "/repos/test", BASE, paths)
        self.assertTrue(api.path.endswith("?ref=" + BASE))
        self.assertEqual(covered, {paths[0]: [OWNER], paths[1]: []})
        candidate = case(paths)
        candidate["base_codeowners"] = covered
        self.assertEqual(artemy.assess(candidate, policy())["disposition"], "BLOCKED")

    def test_human_review_requires_effective_decision_and_verified_permission(self):
        candidate = case()
        candidate["effective_review_decision"] = "REVIEW_REQUIRED"
        self.assertEqual(artemy.assess(candidate, policy())["disposition"], "BLOCKED")
        candidate["effective_review_decision"] = "APPROVED"
        candidate["reviews"][-1]["authority_verified"] = False
        self.assertEqual(artemy.assess(candidate, policy())["disposition"], "BLOCKED")
        review = {"user":{"type":"User","login":OWNER,"id":9},"author_association":"MEMBER"}

        class Repo:
            def __init__(self, permission):
                self.permission = permission
            def get(self, path):
                return {"user":{"login":OWNER,"id":9},"permission":self.permission}
        self.assertTrue(artemy.reviewer_authority(Repo("write"), "/repos/test", review))
        self.assertFalse(artemy.reviewer_authority(Repo("read"), "/repos/test", review))

    def test_attempt_job_requires_exact_id_and_latest_attempt(self):
        item = {"id":27,"name":"validate-app","status":"completed","conclusion":"success"}
        job = dict(item, run_id=9, run_attempt=2, head_sha=HEAD,
                   check_run_url="https://api.github.com/repos/test/check-runs/27")
        self.assertTrue(artemy.check_job_matches([job], item, 9, 2, HEAD, "/repos/test"))
        for stale in (dict(job, run_attempt=1), dict(job, id=28), dict(job, run_id=10),
                      dict(job, check_run_url="https://api.github.com/repos/test/check-runs/28")):
            self.assertFalse(artemy.check_job_matches([stale], item, 9, 2, HEAD, "/repos/test"))

    def test_exact_ci_association_rejects_stale_base(self):
        pr = {"number":42,"base":{"ref":"main","repo":{"id":1}},"head":{"ref":"topic","repo":{"id":2}}}
        run = {"pull_requests":[{"number":42,
            "base":{"sha":BASE,"ref":"main","repo":{"id":1}},
            "head":{"sha":HEAD,"ref":"topic","repo":{"id":2}}}]}
        self.assertTrue(artemy.exact_run_association(run, pr, BASE, HEAD))
        self.assertFalse(artemy.exact_run_association(run, pr, "c"*40, HEAD))
        self.assertFalse(artemy.exact_run_association({}, pr, BASE, HEAD))

    def test_routine_without_human_is_ready_not_approved(self):
        c=case()
        c["reviews"]=c["reviews"][:1]
        self.assertEqual(artemy.assess(c,policy())["disposition"],"READY FOR HUMAN SIGN-OFF")

    def test_sensitive_requires_owner_human_and_enforced_review(self):
        c=case(("supabase/migrations/001.sql",))
        c["reviews"]=c["reviews"][:1]
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")
        p=policy()
        p["sensitive_owner_logins"]=[]
        self.assertEqual(artemy.assess(c,p)["disposition"],"BLOCKED")
        p=policy()
        p["required_reviews_enforced"]=False
        self.assertEqual(artemy.assess(c,p)["disposition"],"BLOCKED")

    def test_sensitive_codeowner_ruleset_and_file_are_mandatory(self):
        candidate=case(("supabase/migrations/001.sql",))
        p=policy()
        candidate["base_codeowners"]={}
        self.assertEqual(artemy.assess(candidate,p)["disposition"],"BLOCKED")
        candidate["base_codeowners"]={"supabase/migrations/001.sql":[OWNER]}
        p=policy()
        p["codeowner_reviews_enforced"]=False
        self.assertEqual(artemy.assess(candidate,p)["disposition"],"BLOCKED")

    def test_sensitive_nonowner_human_cannot_sign(self):
        c=case(("apps/api/src/ledger.ts",))
        c["reviews"][-1]["login"]="other-person"
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_sensitive_current_owner_approval_is_separate_from_codex(self):
        c=case(("apps/treasury/src/page.tsx",))
        self.assertEqual(artemy.assess(c,policy())["disposition"],"CHECKS SATISFIED")
        c["reviews"][-1]["login"]="author"
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_changed_head_invalidates_check_and_approval(self):
        c=case()
        c["head_sha"]="c"*40
        result=artemy.assess(c,policy())
        self.assertEqual(result["disposition"],"BLOCKED")
        self.assertEqual(result["checks"][artemy.CHECKS[0]],"MISSING")

    def test_skipped_failed_and_missing_checks_never_pass(self):
        for status,conclusion in [("completed","skipped"),("completed","failure"),
                                  ("in_progress",None)]:
            with self.subTest(status=status,conclusion=conclusion):
                c=case()
                c["checks"][0].update(status=status,conclusion=conclusion)
                self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")
        c=case()
        c["checks"].pop()
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_spoofed_workflow_check_not_trusted(self):
        c=case()
        c["checks"][0]["verified_workflow"]=".github/workflows/malicious.yml"
        result=artemy.assess(c,policy())
        self.assertEqual(result["disposition"],"BLOCKED")
        self.assertEqual(result["checks"][artemy.CHECKS[0]],"MISSING")

    def test_unattributed_check_not_trusted(self):
        c=case()
        c["checks"][0]["app_slug"]="unverified-app"
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_codex_silence_missing_or_unreadable(self):
        c=case()
        c["reviews"]=c["reviews"][1:]
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")
        c=case()
        c["codex_comments"]=None
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")
        c=case()
        c["codex_comments"]=[{"path":"apps/web/page.tsx","line":12}]
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_codex_comment_without_explicit_approval_is_not_clean(self):
        c=case()
        c["reviews"][0]["state"]="COMMENTED"
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_unknown_sensitive_path_and_workflow_changes(self):
        for path in ("mystery/new.ts",".github/workflows/ci.yml",
                     "packages/lib/src/index.ts","apps/app/src/pay.ts",
                     "../escape", "docs/financial/LEDGER.md"):
            with self.subTest(path=path):
                self.assertTrue(artemy.assess(case((path,)),policy())["sensitive"])

    def test_duplicate_conflicting_check_results(self):
        c=case()
        c["checks"].append(dict(c["checks"][0],conclusion="failure"))
        result=artemy.assess(c,policy())
        self.assertEqual(result["checks"][artemy.CHECKS[0]],"INCONCLUSIVE")
        self.assertEqual(result["disposition"],"BLOCKED")

    def test_wrong_repository_and_invalid_source_block(self):
        c=case()
        c["repository"]="other/repo"
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")
        c=case(head="main")
        self.assertEqual(artemy.assess(c,policy())["disposition"],"BLOCKED")

    def test_collector_authenticates_real_workflow_metadata(self):
        candidate=case()
        class FakeAPI:
            def get(self, path):
                if path.endswith("/pulls/42"):
                    return {"number":42,"state":"open","merged":False,"base":{"repo":{"full_name":artemy.REPO,"id":1},"ref":"main","sha":BASE},
                            "head":{"sha":HEAD,"ref":"topic","repo":{"id":1}},"draft":False,"user":{"login":"author"}}
                if path.endswith("/branches/main"):
                    return {"commit":{"sha":BASE}}
                if "/actions/runs/" in path:
                    workflow_id=int(path.rsplit("/",1)[-1])
                    allowed = ".github/workflows/ci.yml" if workflow_id == 101 else (
                        ".github/workflows/malicious.yml")
                    return {"id":workflow_id,"head_sha":HEAD,"repository":{"full_name":artemy.REPO},
                            "event":"pull_request","path":allowed,"run_attempt":1,"check_suite_id":50,
                            "pull_requests":[{"number":42,"base":{"sha":BASE,"ref":"main","repo":{"id":1}},
                                              "head":{"sha":HEAD,"ref":"topic","repo":{"id":1}}}]}
                if "/contents/.github/workflows/ci.yml?ref=" in path:
                    source = pathlib.Path(".github/workflows/ci.yml").read_bytes()
                    digest = hashlib.sha1(b"blob " + str(len(source)).encode() + b"\0" + source,
                                          usedforsecurity=False).hexdigest()
                    return {"type": "file", "path": ".github/workflows/ci.yml", "sha": digest}
                raise AssertionError("Unexpected GitHub API endpoint: " + path)
            def pages(self, path, key=None):
                if path.endswith("/files"):
                    return [{"filename":"apps/web/src/page.tsx"}]
                if path.endswith("/attempts/1/jobs"):
                    return [{"id":500,"run_id":101,"run_attempt":1,"head_sha":HEAD,
                             "name":"validate-web","status":"completed","conclusion":"success",
                             "check_run_url":"https://api.github.com/repos/neptliumtech/neptlium/check-runs/500"}]
                if path.endswith("/check-runs?filter=all"):
                    return [{"id":500,"check_suite":{"id":50},"name":name,"status":"completed","conclusion":"success",
                             "head_sha":HEAD,"app":{"slug":"github-actions","id":artemy.ACTIONS_APP_ID},
                             "details_url":"https://github.com/neptliumtech/neptlium/actions/runs/"
                                           + ("102" if name==artemy.CHECKS[0] else "101")
                                           + "/job/500",
                             "html_url":"https://github.com/neptliumtech/neptlium/actions/runs/101/job/500"}
                            for name in artemy.CHECKS]
                if path.endswith("/reviews"):
                    return [{"user":{"login":"author"},"state":"COMMENTED","commit_id":HEAD}]
                if path.endswith("/comments"):
                    return []
                raise AssertionError("Unexpected GitHub API list endpoint: " + path)
        report=artemy.collect(FakeAPI(),42,{"codex_login":None})
        self.assertIsNone(report["checks"][0]["verified_workflow"])
        by_name = {check["name"]:check for check in report["checks"]}
        self.assertTrue(by_name["validate-web"]["attempt_verified"])
        self.assertFalse(by_name["validate-app"]["attempt_verified"])
        assessment=artemy.assess(report,policy())
        self.assertEqual(assessment["checks"][artemy.CHECKS[0]],"MISSING")
        self.assertEqual(assessment["disposition"],"BLOCKED")

    def test_collector_rejects_changed_head_after_fetch(self):
        class MovingAPI:
            reads=0
            def get(self,path):
                if path.endswith("/branches/main"):
                    return {"commit":{"sha":BASE}}
                if path.endswith("/pulls/42"):
                    self.reads+=1
                    return {"number":42,"state":"open","merged":False,"base":{"repo":{"full_name":artemy.REPO},"ref":"main","sha":BASE},
                            "head":{"sha":HEAD if self.reads==1 else "c"*40},
                            "draft":False,"user":{"login":"author"}}
                raise AssertionError(path)
            def pages(self,path,key=None):
                return []
        with self.assertRaises(ValueError):
            artemy.collect(MovingAPI(),42,{"codex_login":None})

    def test_direct_pr_and_review_events_do_not_route_trusted_collection(self):
        self.assertEqual(artemy.numbers_for_event(None, {"pull_request": {"number": 64}}), [])

    def test_signal_uses_repo_branch_when_commit_association_is_absent(self):
        class Fake:
            paths = []
            def get(self, path):
                self.paths.append(path)
                return [] if "/commits/" in path else [
                    {"number": 64, "state": "open", "base": {"ref": "main", "repo": {"full_name": artemy.REPO}},
                     "head": {"ref": "example/topic", "repo": {"full_name": "fork/neptlium"}}}]

        run = {"name": "Artemy PR activity signal", "event": "pull_request_review",
               "path": ".github/workflows/artemy-pr-signal.yml",
               "head_repository": {"full_name": "fork/neptlium"}, "head_branch": "example/topic",
               "head_sha": HEAD, "pull_requests": []}
        api = Fake()
        self.assertEqual(artemy.numbers_for_event(api, {"workflow_run": run}), [64])
        self.assertEqual(api.paths, ["/repos/" + artemy.REPO + "/commits/" + HEAD + "/pulls?per_page=10",
                                     "/repos/" + artemy.REPO + "/pulls?state=open&base=main&head=fork%3Aexample%2Ftopic&per_page=10"])

    def test_unresolved_fork_does_not_fan_out_and_schedule_covers_conflict(self):
        class Fake:
            paths = []
            def get(self, path):
                self.paths.append(path)
                if "per_page=40" in path:
                    return [{"number": 91, "state": "open", "base": {"ref": "main",
                             "repo": {"full_name": artemy.REPO}}}]
                return []

        run = {"name": "Artemy PR activity signal", "event": "pull_request",
               "path": ".github/workflows/artemy-pr-signal.yml", "head_sha": HEAD,
               "head_repository": {"full_name": "fork/neptlium"}, "head_branch": "unknown"}
        api = Fake()
        self.assertEqual(artemy.numbers_for_event(api, {"workflow_run": run}), [])
        self.assertEqual(len(api.paths), 2)
        self.assertTrue(all("per_page=10" in path for path in api.paths))
        self.assertEqual(artemy.numbers_for_event(api, {"schedule": "19 */6 * * *"}), [91])
        self.assertIn("sort=updated&direction=desc&per_page=40", api.paths[-1])

    def test_canonical_target_is_rechecked_when_pr_closes_or_retargets(self):
        base = {"repo": {"full_name": artemy.REPO}, "ref": "main", "sha": BASE}
        initial = {"number": 42, "state": "open", "merged": False, "draft": False,
                   "base": base, "head": {"sha": HEAD}}

        class Fake:
            def __init__(self, first, last):
                self.responses = [first, last]
                self.collection_started = False

            def get(self, path):
                if path.endswith("/branches/main"):
                    return {"commit":{"sha":BASE}}
                return self.responses.pop(0)

            def pages(self, path, key=None):
                self.collection_started = True
                return []

        for invalid in (dict(initial, state="closed"), dict(initial, merged=True),
                        dict(initial, base=dict(base, ref="other")),
                        dict(initial, base=dict(base, repo={"full_name": "other/repo"}))):
            with self.subTest(invalid=invalid):
                api = Fake(invalid, initial)
                with self.assertRaises(ValueError):
                    artemy.collect(api, 42, {})
                self.assertFalse(api.collection_started)
                with self.assertRaises(ValueError):
                    artemy.collect(Fake(initial, invalid), 42, {})

    def test_fork_ci_associations_are_eligible_for_canonical_revalidation(self):
        run = {"name": "CI", "event": "pull_request", "head_repository": {"full_name": "fork/neptlium"},
               "pull_requests": [{"number": 81}]}
        self.assertEqual(artemy.numbers_for_event(None, {"workflow_run": run}), [81])

    def test_shared_sha_fallback_ignores_unrelated_head_and_uses_bounded_branch_lookup(self):
        canonical_base = {"ref": "main", "repo": {"full_name": artemy.REPO}}

        class Repo:
            def get(self, path):
                if "/commits/" in path:
                    return [{"number": 1, "state": "open", "base": canonical_base,
                             "head": {"ref": "other", "repo": {"full_name": "fork/neptlium"}}}]
                assert "head=fork%3Atopic" in path and "per_page=10" in path
                return [{"number": 2, "state": "open", "base": canonical_base,
                         "head": {"ref": "topic", "repo": {"full_name": "fork/neptlium"}}}]

        run = {"name": "CI", "event": "pull_request", "head_repository": {"full_name": "fork/neptlium"},
               "head_sha": HEAD, "head_branch": "topic", "pull_requests": []}
        self.assertEqual(artemy.numbers_for_event(Repo(), {"workflow_run": run}), [2])

    def test_ci_branch_recovery_only_for_not_found_or_unprocessable_sha(self):
        run = {"name":"CI","event":"pull_request","head_repository":{"full_name":"fork/neptlium"},
               "head_branch":"topic","head_sha":HEAD}
        class Repo:
            def __init__(self, error):
                self.error = error
            def get(self, path):
                if "/commits/" in path:
                    raise urllib.error.HTTPError(path, self.error, "", None, None)
                return [{"number":51,"state":"open","base":{"ref":"main","repo":{"full_name":artemy.REPO}},
                         "head":{"ref":"topic","repo":{"full_name":"fork/neptlium"}}}]
        for status in (404, 422):
            self.assertEqual(artemy.numbers_for_event(Repo(status), {"workflow_run":run}), [51])
        with self.assertRaises(urllib.error.HTTPError):
            artemy.numbers_for_event(Repo(403), {"workflow_run":run})

    def test_manual_exact_pr_avoids_inventory_and_rejects_non_numeric_input(self):
        self.assertEqual(artemy.numbers_for_event(None, {"inputs": {"pr_number": "416"}}), [416])
        with self.assertRaises(ValueError):
            artemy.numbers_for_event(None, {"inputs": {"pr_number": "41/6"}})

    def test_draft_status_must_be_boolean_and_stable(self):
        base = {"repo": {"full_name": artemy.REPO}, "ref": "main", "sha": BASE}
        valid = {"number": 42, "state": "open", "merged": False, "draft": False,
                 "base": base, "head": {"sha": HEAD}}

        class Repo:
            def __init__(self, first, last):
                self.responses = [first, last]
            def get(self, path):
                if path.endswith("/branches/main"):
                    return {"commit":{"sha":BASE}}
                return self.responses.pop(0)
            def pages(self, path, key=None):
                return []

        for invalid in (dict(valid, draft=None), dict(valid, draft="false")):
            with self.assertRaises(ValueError):
                artemy.collect(Repo(invalid, valid), 42, {})
        for changed in (dict(valid, draft=True), dict(valid, draft=None)):
            with self.assertRaises(ValueError):
                artemy.collect(Repo(valid, changed), 42, {})

    def test_signal_uses_bound_pr_number_and_rejects_imposter_workflow(self):
        class NoAPI:
            def pages(self, path):
                raise AssertionError(path)

        run = {"name": "Artemy PR activity signal", "event": "pull_request",
               "path": ".github/workflows/artemy-pr-signal.yml",
               "pull_requests": [{"number": 64}, {"number": True}, {"number": "77"}]}
        self.assertEqual(artemy.numbers_for_event(NoAPI(), {"workflow_run": run}), [64])
        for override in ({"path": ".github/workflows/other.yml"}, {"event": "workflow_dispatch"}):
            self.assertEqual(artemy.numbers_for_event(NoAPI(), {"workflow_run": dict(run, **override)}), [])

if __name__=="__main__":
    unittest.main()
