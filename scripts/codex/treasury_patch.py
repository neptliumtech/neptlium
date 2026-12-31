"""Validate model patches in a disposable, credential-free Git worktree."""
import pathlib
import re
import subprocess
import sys

ALLOWED = frozenset({
    "apps/api/src/admin-routes.ts",
    "apps/api/src/treasury-destination-domain.ts",
    "apps/api/src/treasury-destination-repository.ts",
    "apps/api/test/admin-authority.test.mjs",
    "apps/api/test/treasury-control-plane.test.mjs",
})
MAX_BYTES = 262144

def git(*args, data=None):
    return subprocess.check_output(["git", *args], input=data)

def require(condition, message):
    if not condition:
        raise ValueError(message)

def validate(patch, expected_tree):
    require(re.fullmatch(r"[0-9a-f]{40}", expected_tree), "invalid tree")
    require(git("write-tree").decode().strip() == expected_tree, "tree mismatch")
    require(not git("diff", "--name-only", "-z"), "dirty worktree")
    require(not git("ls-files", "--others", "--exclude-standard", "-z"), "untracked files")
    require(0 < len(patch) <= MAX_BYTES, "invalid patch size")
    if patch.strip() == b"NO_CHANGE":
        return expected_tree
    text = patch.decode("utf-8", errors="strict")
    require("\x00" not in text and "\r" not in text, "invalid encoding")
    headers = re.findall(r"(?m)^diff --git a/(\S+) b/(\S+)$", text)
    require(headers and len(headers) == text.count("\ndiff --git ") + 1
            and text.startswith("diff --git "), "invalid patch headers")
    paths = set()
    for old, new in headers:
        require(old == new and old in ALLOWED and old not in paths, "path denied")
        paths.add(old)
        entry = git("ls-files", "-s", "--", old).decode()
        require(entry.startswith("100644 ") and entry.endswith("\t" + old + "\n"),
                "not an existing regular file")
    require(not re.search(r"(?m)^(?:new file mode|deleted file mode|old mode|new mode|rename from|rename to|copy from|copy to|GIT binary patch|Binary files)", text),
            "operation denied")
    before = git("write-tree").decode().strip()
    git("apply", "--check", "--index", "--whitespace=error", "-", data=patch)
    git("apply", "--index", "--whitespace=error", "-", data=patch)
    after = git("write-tree").decode().strip()
    changes = git("diff-tree", "--no-commit-id", "-r", "--name-status", "-z", before, after).decode().split("\x00")
    require(changes[-1] == "" and len(changes) > 1, "empty change")
    require(len(changes[:-1]) % 2 == 0, "invalid change list")
    require(all(changes[i] == "M" and changes[i+1] in paths for i in range(0,len(changes)-1,2)), "unexpected tree changes")
    require(set(changes[1:-1:2]) == paths, "path mismatch")
    for path in paths:
        require(git("ls-files", "-s", "--", path).startswith(b"100644 "), "mode changed")
    git("diff", "--cached", "--check", before)
    return after

if __name__ == "__main__":
    try:
        if len(sys.argv) != 3:
            raise ValueError("expected patch path and tree")
        with pathlib.Path(sys.argv[1]).open("rb") as source:
            patch = source.read(MAX_BYTES + 1)
        print(validate(patch, sys.argv[2]))
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        print("Treasury patch rejected: " + type(exc).__name__, file=sys.stderr)
        sys.exit(1)
