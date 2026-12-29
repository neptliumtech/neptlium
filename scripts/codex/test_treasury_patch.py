import os
import pathlib
import subprocess
import tempfile
import unittest
import treasury_patch as validator

class TreasuryPatchTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        old = os.getcwd()
        os.chdir(self.tmp.name)
        self.addCleanup(os.chdir, old)
        self.git("init", "-q")
        self.path = sorted(validator.ALLOWED)[0]
        for name in (self.path, "outside.txt"):
            p = pathlib.Path(name)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text("original\n")
        self.git("add", ".")
        self.tree = self.git("write-tree").decode().strip()

    def git(self, *args):
        return subprocess.check_output(["git", *args])

    def patch(self, path):
        p = pathlib.Path(path)
        p.write_text("replacement\n")
        diff = self.git("diff", "--binary")
        p.write_text("original\n")
        return diff

    def reject(self, patch, tree=None):
        with self.assertRaises((ValueError, subprocess.CalledProcessError)):
            validator.validate(patch, self.tree if tree is None else tree)

    def test_valid(self):
        result = validator.validate(self.patch(self.path), self.tree)
        self.assertNotEqual(result, self.tree)
        self.assertEqual(pathlib.Path(self.path).read_text(), "replacement\n")

    def test_no_change(self):
        self.assertEqual(validator.validate(b"NO_CHANGE\n", self.tree), self.tree)

    def test_outside_scope(self):
        self.reject(self.patch("outside.txt"))
        self.assertEqual(self.git("write-tree").decode().strip(), self.tree)

    def test_stale_tree(self):
        self.reject(self.patch(self.path), "0" * 40)

    def test_invalid_payloads(self):
        for payload in (b"", b"x" * (validator.MAX_BYTES + 1), b"\xff", b"\x00", b"garbage"):
            with self.subTest(size=len(payload)):
                self.reject(payload)

    def test_dirty(self):
        patch = self.patch(self.path)
        pathlib.Path("outside.txt").write_text("dirty\n")
        self.reject(patch)

    def test_untracked(self):
        patch = self.patch(self.path)
        pathlib.Path("untracked").touch()
        self.reject(patch)

    def test_mode(self):
        self.reject(f"diff --git a/{self.path} b/{self.path}\nold mode 100644\nnew mode 100755\n".encode())

    def test_delete(self):
        pathlib.Path(self.path).unlink()
        patch = self.git("diff")
        pathlib.Path(self.path).write_text("original\n")
        self.reject(patch)

    def test_mixed_scope(self):
        self.reject(self.patch(self.path) + self.patch("outside.txt"))

    def test_traversal(self):
        self.reject(self.patch(self.path).replace(self.path.encode(), b"../outside.txt"))

if __name__ == "__main__":
    unittest.main()
