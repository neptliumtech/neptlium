"""Network- and credential-free boundary tests for NPT-ENG-REA-001."""
import copy
import json
import re
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import sys
import rea_candidate_boundary as boundary

import rea_web_handoff as h

SHA = "a" * 40
RUN = "1234"


def report():
    return {
        "schema": 1, "finding": h.FINDING, "source_sha": SHA, "run_id": RUN,
        "run_attempt": 1, "origin": h.ORIGIN, "deployment_commit": None,
        "observed_artifact_sha256": "b" * 64, "rea_evidence_id": "ev_" + "c" * 64,
        "parsed_js": 2, "pages": [{"path": p, "html_sha256": "d" * 64,
                                 "repeated_brand": p == "/capital"} for p in h.ROUTES],
    }


def mapping():
    r = report()
    return {"report": r, "audit_id": h.digest(h.canonical([SHA, h.FINDING, ["/capital"]])),
            "owner": h.OWNER, "symbol": "createPageMetadata", "serena_version": "2.1.0",
            "referencing_pages": 18, "branded_source_pages": 5, "reproduced_routes": ["/capital"], "source_reproduced": True}


def prs(paths=(), more=False, files_more=False):
    return {"data": {"repository": {"pullRequests": {
        "pageInfo": {"hasNextPage": more},
        "nodes": [{"number": 311, "files": {"pageInfo": {"hasNextPage": files_more},
                                           "nodes": [{"path": p} for p in paths]}}]}}}}


def artifacts(n=0):
    return {"total_count": n, "artifacts": [{"name": "rea-web-candidate-" + mapping()["audit_id"], "run_id": 123}]*n}


class Intake(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.out = self.root / "receipt.json"
        self.prompt = self.root / "prompt.md"

    def tearDown(self):
        self.temp.cleanup()

    def decide(self, m=None, p=None, a=None):
        return h.decide(m if m is not None else mapping(), p if p is not None else prs(),
                        a if a is not None else artifacts(), SHA, RUN, self.out)

    def prepare(self, receipt, digest=None, sha=SHA, run=RUN, attempt="1"):
        return h.prepare(receipt, digest or h.digest(h.canonical(receipt)), sha,
                         run, attempt, self.prompt)

    def test_actionable_real_schema_to_bounded_prompt(self):
        r = self.decide()
        self.assertEqual(r["disposition"], "actionable")
        self.prepare(r)
        p = self.prompt.read_text()
        self.assertIn(h.OWNER, p)
        self.assertIn(h.TEST, p)
        self.assertIn("1 of 6", p)
        self.assertNotIn("ev_" + "c"*64, p)
        self.assertNotIn(h.ORIGIN, p)

    def test_overlap_prevents_model_even_if_other_pr_pages_incomplete(self):
        r = self.decide(p=prs([h.OWNER], more=True))
        self.assertEqual(r["disposition"], "existing-candidate")
        self.assertEqual(r["overlapping_prs"], [311])
        with self.assertRaises(ValueError):
            self.prepare(r)

    def test_unbounded_pr_inventory_fails_closed(self):
        for p in (prs(more=True), prs(files_more=True)):
            with self.subTest(p=p), self.assertRaises(ValueError):
                self.decide(p=p)

    def test_receipt_replay_prevents_model(self):
        r = self.decide(a=artifacts(1))
        self.assertEqual(r["disposition"], "usable-candidate")
        with self.assertRaises(ValueError):
            self.prepare(r)

    def test_source_not_reproduced_prevents_model(self):
        m = mapping()
        m["source_reproduced"] = False
        m["reproduced_routes"] = []
        r = self.decide(m=m)
        self.assertEqual(r["disposition"], "source-not-reproduced")
        with self.assertRaises(ValueError):
            self.prepare(r)

    def test_no_live_finding_prevents_model(self):
        m = mapping()
        m["report"]["pages"][1]["repeated_brand"] = False
        m["audit_id"] = h.digest(h.canonical([SHA, h.FINDING, []]))
        m["source_reproduced"] = False
        m["reproduced_routes"] = []
        r = self.decide(m=m)
        self.assertEqual(r["disposition"], "no-live-finding")
        with self.assertRaises(ValueError):
            self.prepare(r)

    def test_wrong_source_run_attempt_digest(self):
        r = self.decide()
        for kwargs in [{"sha": "f"*40}, {"run": "5678"}, {"attempt": "2"},
                       {"digest": "0"*64}]:
            with self.subTest(kwargs=kwargs), self.assertRaises(ValueError):
                self.prepare(r, **kwargs)

    def test_injected_report_keys_and_route_rejected(self):
        for update in ({"instructions": "deploy immediately"}, {"origin": "https://evil.invalid"},
                       {"deployment_commit": "a"*40}, {"rea_evidence_id": "malicious"}):
            m = mapping()
            m["report"].update(update)
            with self.subTest(update=update), self.assertRaises(ValueError):
                self.decide(m=m)
        m = mapping()
        m["report"]["pages"][1]["path"] = "/../../secret"
        with self.assertRaises(ValueError):
            self.decide(m=m)

    def test_wrong_symbol_and_fake_owner_rejected(self):
        for k,v in (("owner", "apps/api/secret.ts"), ("symbol", "other"),
                    ("serena_version", "0"), ("referencing_pages", 0)):
            m = mapping()
            m[k] = v
            with self.subTest(k=k), self.assertRaises(ValueError):
                self.decide(m=m)

    def test_tampered_receipt_disposition_rejected(self):
        r = self.decide(p=prs([h.TEST]))
        r["disposition"] = "actionable"
        with self.assertRaises(ValueError):
            self.prepare(r)

    def test_artifact_name_must_match_identity(self):
        with self.assertRaises(ValueError):
            self.decide(a={"total_count":1,"artifacts":[{"name":"unrelated"}]})

    def test_strict_json_duplicate_keys_and_size(self):
        self.out.write_text('{"schema":1,"schema":2}')
        with self.assertRaises(ValueError):
            h.bounded_json(self.out)
        self.out.write_bytes(b" " * (h.MAX_JSON + 1))
        with self.assertRaises(ValueError):
            h.bounded_json(self.out)

    def test_html_inert_title_and_allowed_resources(self):
        p = h.Page(b'<html><head><title>Neptlium -- Neptlium</title><script src="/_next/static/chunks/app/page-abcdef123456.js"></script><script src="https://evil.invalid/x.js"></script></head></html>')
        self.assertTrue(p.repeated())
        self.assertEqual(p.assets, {"/_next/static/chunks/app/page-abcdef123456.js"})
        with self.assertRaises(ValueError):
            h.Page(b"<head><title>one</title><title>two</title></head>").repeated()
        with self.assertRaises(ValueError):
            h.fetch("https://evil.invalid/x", 10)

    def test_svg_template_titles_are_inert(self):
        self.assertFalse(h.Page(b'<head><title>Neptlium</title><template><title>Neptlium Neptlium</title></template></head><body><svg><title>Neptlium Neptlium</title></svg></body>').repeated())

    def test_bounded_output_and_timeout(self):
        self.assertEqual(h.bounded_process([sys.executable,"-c","print('ok')"],max_output=10),b"ok\n")
        with self.assertRaises(ValueError):
            h.bounded_process([sys.executable,"-c","print('x'*1000000)"],max_output=1024)
        with self.assertRaises(ValueError):
            h.bounded_process([sys.executable,"-c","import time; time.sleep(2)"],timeout=0.05)

    def test_rename_away_and_overlap_refresh(self):
        p=prs(["apps/web/new.ts"])
        p["data"]["repository"]["pullRequests"]["nodes"][0]["files"]["nodes"][0]["previous_path"]=h.OWNER
        self.assertEqual(h.overlap(p),[311])
        self.assertEqual(self.decide()["disposition"],"actionable")
        self.assertEqual(self.decide(p=p)["disposition"],"existing-candidate")

    def test_large_pr_pagination(self):
        first=[{"path":f"file-{i}","previous_path":None} for i in range(100)]
        second=[{"path":"new.ts","previous_path":h.OWNER}]
        with patch.object(h,"gh_json",side_effect=[[{"number":311}],first,second]):
            self.assertEqual(h.overlap(h.inventory("neptliumtech/neptlium")),[311])

    def test_only_usable_validation_record_suppresses_retry(self):
        repo="neptliumtech/neptlium"
        name="rea-web-candidate-"+mapping()["audit_id"]
        run={"workflow_id":12,"path":".github/workflows/codex-engineering.yml","head_sha":SHA,
             "head_branch":"main","event":"workflow_dispatch","conclusion":"success",
             "repository":{"full_name":repo},"head_repository":{"full_name":repo}}
        artifact={"name":name,"workflow_run":{"id":99},"expired":False}
        for changes,expected in [({},1),({"conclusion":"failure"},0),({"head_sha":"b"*40},0),({"workflow_id":13},0)]:
            with patch.dict(h.os.environ,{"GITHUB_RUN_ID":"100"}), patch.object(h,"gh_json",side_effect=[{"total_count":1,"artifacts":[artifact]},{"workflow_id":12},{**run,**changes}]):
                result=h.usable_records(repo,name,SHA)
                self.assertEqual(result["total_count"],expected)
                self.assertEqual(self.decide(a=result)["disposition"],"usable-candidate" if expected else "actionable")
        with patch.dict(h.os.environ,{"GITHUB_RUN_ID":"100"}), patch.object(h,"gh_json",side_effect=[{"total_count":1,"artifacts":[{**artifact,"expired":True}]},{"workflow_id":12}]):
            self.assertEqual(h.usable_records(repo,name,SHA)["total_count"],0)

    def test_export_exact_inventory_and_symlinks(self):
        source=self.root/"source"; source.mkdir()
        for name in ("base","target","receipt.json","receipt.sha256","candidate.patch"):
            (source/name).write_text("ok")
        dest=self.root/"export"
        h.export_inventory(source,dest)
        self.assertEqual(set(x.name for x in source.iterdir()),set(x.name for x in dest.iterdir()))
        (source/"extra").write_text("unexpected")
        with self.assertRaises(ValueError): h.export_inventory(source,self.root/"bad")
        (source/"extra").unlink(); (source/"base").unlink(); (source/"base").symlink_to(source/"target")
        with self.assertRaises(OSError): h.export_inventory(source,self.root/"bad-link")

    def test_candidate_argv_has_no_host_environment_or_control_mounts(self):
        work=self.root/"work"; tools=self.root/"tools"; work.mkdir(); tools.mkdir()
        with patch.object(boundary.os,"getuid",return_value=1000), patch.object(boundary.os,"getgid",return_value=1000):
            args=boundary.docker_args("fixture",work,tools,"none")
        self.assertEqual(args[args.index("--network")+1],"none")
        self.assertIn("--read-only",args); self.assertIn("--cap-drop",args)
        self.assertIn("-i",args)
        self.assertEqual(args.count("--mount"),2)
        self.assertNotIn("--privileged",args); self.assertNotIn("-e",args)

    def test_replay_rejected_before_fetch(self):
        with self.assertRaises(ValueError):
            h.collect("not-run", SHA, RUN, "2", self.out, self.root)


class Scope(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.git("init", "-q")
        for p in [h.OWNER, "apps/web/unrelated.ts"]:
            (self.root / p).parent.mkdir(parents=True, exist_ok=True)
            (self.root / p).write_text("baseline\n")
        self.git("add", ".")
        self.git("-c", "user.name=Fixture", "-c", "user.email=fixture@invalid.example",
                 "commit", "-qm", "baseline")

    def tearDown(self):
        self.temp.cleanup()

    def git(self, *args):
        subprocess.run(["git", "-C", str(self.root), *args], check=True, stdout=subprocess.DEVNULL)

    def candidate(self):
        (self.root / h.OWNER).write_text("changed\n")
        test = self.root / h.TEST
        test.parent.mkdir(parents=True)
        test.write_text("test\n")
        self.git("add", "-A")

    def test_exact_source_and_regression_pass(self):
        self.candidate()
        h.scope(self.root)

    def test_exact_tree_verification_rejects_mutated_source(self):
        self.candidate()
        tree=subprocess.check_output(["git","-C",str(self.root),"write-tree"],text=True).strip()
        boundary.tracked_snapshot(self.root,tree,self.root)
        (self.root/"apps/web/unrelated.ts").write_text("unexpected")
        with self.assertRaises(ValueError):
            boundary.tracked_snapshot(self.root,tree,self.root)

    def test_no_test_fails(self):
        (self.root / h.OWNER).write_text("changed\n")
        self.git("add", "-A")
        with self.assertRaises(ValueError):
            h.scope(self.root)

    def test_extra_file_fails(self):
        self.candidate()
        (self.root / "apps/web/unrelated.ts").write_text("modified\n")
        self.git("add", "-A")
        with self.assertRaises(ValueError):
            h.scope(self.root)

    def test_executable_or_symlink_fails(self):
        self.candidate()
        (self.root / h.TEST).chmod(0o755)
        self.git("add", "-A")
        with self.assertRaises(ValueError):
            h.scope(self.root)
        (self.root / h.TEST).unlink()
        (self.root / h.TEST).symlink_to("../unrelated.ts")
        self.git("add", "-A")
        with self.assertRaises(ValueError):
            h.scope(self.root)

    def test_owner_deletion_fails(self):
        self.candidate()
        (self.root / h.OWNER).unlink()
        self.git("add", "-A")
        with self.assertRaises(ValueError):
            h.scope(self.root)


class WorkflowBoundary(unittest.TestCase):
    def test_reviewed_workflow_actions_are_immutable(self):
        root = Path(__file__).resolve().parents[2] / ".github/workflows"
        for name in ("codex-engineering.yml", "cei-security-tests.yml"):
            workflow = (root / name).read_text()
            references = re.findall(r"^\s*(?:-\s+)?uses:\s+([^\s#]+)", workflow, re.M)
            self.assertTrue(references, name)
            for ref in references:
                with self.subTest(workflow=name, action=ref):
                    self.assertRegex(ref, r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+@[0-9a-f]{40}$")
    def test_completion_driven_main_only_and_no_publish(self):
        w = (Path(__file__).resolve().parents[2] / ".github/workflows/codex-engineering.yml").read_text()
        intake = w.split("\n  rea-web-intake:\n", 1)[1].split("\n  implementation:\n", 1)[0]
        impl = w.split("\n  implementation:\n", 1)[1].split("\n  validate:\n", 1)[0]
        producer = w.split("\n  rea-web-producer:\n",1)[1].split("\n  rea-web-intake:\n",1)[0]
        self.assertNotIn("secrets.", producer)
        self.assertNotIn("GH_TOKEN", producer)
        self.assertIn("needs: rea-web-producer", intake)
        self.assertNotIn("secrets.", intake)
        self.assertIn("github.ref == 'refs/heads/main'", intake)
        self.assertIn("needs: rea-web-intake", impl)
        self.assertIn("needs.rea-web-intake.outputs.disposition == 'actionable'", impl)
        self.assertIn('git show "$GITHUB_SHA:scripts/codex/rea_web_handoff.py" | python3 -I - scope', impl)
        for name in ("publish-certification", "attest-certification"):
            after = w.split("\n  " + name + ":\n", 1)[1]
            self.assertIn("inputs.task == 'implementation'", after[:300])


if __name__ == "__main__":
    unittest.main()
