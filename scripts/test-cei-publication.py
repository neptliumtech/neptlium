"""Execute the actual embedded publisher against an isolated GitHub API double."""
import base64
import hashlib
import json
import os
import pathlib
import subprocess
import tempfile
import unittest
from unittest.mock import patch

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = (ROOT / ".github/workflows/codex-engineering.yml").read_text()
BLOCK = SOURCE.split("  publish-certification:", 1)[1].split("  attest-certification:", 1)[0]
CODE = "\n".join(line[10:] for line in BLOCK.split("python3 - <<'PY'\n", 1)[1].split("\n          PY", 1)[0].splitlines())
PROGRAM = compile(CODE, "actual-publisher", "exec")
BASE = "a" * 40
TREE = "b" * 40
TARGET = "feat/cei-01c-certification"
FILE = "docs/engineering/cei-certification.md"

def digest(data):
    return hashlib.sha256(data).hexdigest()

class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.body = b"# Certification\nMission complete.\n"
        self.patch = b"synthetic attested patch"
        self.binding = dict(base=BASE, target=TARGET, digest=digest(self.patch),
                            run="1", attempt="1", mission=digest(b"mission"), path=FILE,
                            tree=TREE, body=base64.b64encode(self.body).decode(),
                            body_digest=digest(self.body))
        self.head = BASE
        self.concurrent = False
        self.parent_tree = "c" * 40
        self.mutations = 0

    def api(self, args, input=None, **kwargs):
        endpoint = args[2]
        data = json.loads(input) if input else {}
        if "/git/ref/" in endpoint:
            return json.dumps({"object": {"sha": self.head}}).encode()
        if "/git/commits/" in endpoint:
            return json.dumps({"tree": {"sha": self.parent_tree}}).encode()
        if endpoint.endswith("/git/blobs"):
            return b'{"sha":"blob"}'
        if endpoint.endswith("/git/trees"):
            return json.dumps({"sha": TREE}).encode()
        if endpoint == "graphql":
            request = data["variables"]["input"]
            self.assertEqual(request["branch"]["branchName"], TARGET)
            self.assertEqual(request["fileChanges"]["additions"][0]["path"], FILE)
            if self.concurrent:
                self.head = "d" * 40
            if request["expectedHeadOid"] != self.head:
                return b'{"errors":[{"message":"stale head"}]}'
            self.mutations += 1
            self.head = "e" * 40
            return json.dumps({"data":{"createCommitOnBranch":{"commit":{"oid":self.head,"tree":{"oid":TREE}}}}}).encode()
        raise AssertionError("Unexpected API call")

    def execute(self, **overrides):
        for name, value in (("base", BASE.encode()), ("target", TARGET.encode()), ("candidate.patch", self.patch)):
            (self.root / name).write_bytes(value)
        env = dict(TARGET=TARGET, ATTESTATION=json.dumps(self.binding), MISSION="mission",
                   GITHUB_RUN_ID="1", GITHUB_RUN_ATTEMPT="1", GITHUB_REPOSITORY="test/repo",
                   GITHUB_STEP_SUMMARY=str(self.root / "summary"))
        env.update(overrides)
        original = pathlib.Path
        def local_path(value):
            return self.root if value == "/tmp/cei-publish" else original(value)
        with patch.dict(os.environ, env, clear=True), patch.object(pathlib, "Path", local_path), patch.object(subprocess, "check_output", self.api):
            exec(PROGRAM, {})

    def reject(self, **overrides):
        with self.assertRaises((AssertionError, ValueError)):
            self.execute(**overrides)
        self.assertEqual(self.mutations, 0)

    def test_success_and_replay(self):
        self.execute()
        self.assertEqual(self.mutations, 1)
        with self.assertRaises(AssertionError):
            self.execute()
        self.assertEqual(self.mutations, 1)

    def test_concurrent_change(self):
        self.concurrent = True
        self.reject()

    def test_stale(self):
        self.head = "d" * 40
        self.reject()

    def test_patch_substitution(self):
        self.patch = b"changed"
        self.reject()

    def test_content_digest(self):
        self.binding["body_digest"] = "wrong"
        self.reject()

    def test_tree(self):
        self.binding["tree"] = "d" * 40
        self.reject()

    def test_branch(self):
        self.reject(TARGET="main")

    def test_path(self):
        self.binding["path"] = ".github/workflows/ci.yml"
        self.reject()

    def test_mission(self):
        self.reject(MISSION="different")

    def test_run(self):
        self.reject(GITHUB_RUN_ID="2")

    def test_attempt(self):
        self.reject(GITHUB_RUN_ATTEMPT="2")

    def test_oversize(self):
        self.patch = b"x" * 16385
        self.binding["digest"] = digest(self.patch)
        self.reject()

    def test_credential(self):
        body = b"password: example"
        self.binding.update(body=base64.b64encode(body).decode(), body_digest=digest(body))
        self.reject()

    def test_binary(self):
        body = b"\xff"
        self.binding.update(body=base64.b64encode(body).decode(), body_digest=digest(body))
        self.reject()

    def test_noop(self):
        self.parent_tree = TREE
        self.reject()

if __name__ == "__main__":
    unittest.main()
