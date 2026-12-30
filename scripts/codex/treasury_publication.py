"""Pure publication preconditions. No credentials or remote mutations."""
import hashlib
import re

TARGET = "fix/npt-prod-002-treasury-authority"
REPOSITORY = "neptliumtech/neptlium"

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def authorize(binding, approval, live, patch, reconstructed_tree):
    fields = {"repository", "target", "pr", "head", "main", "tree", "digest", "run", "attempt"}
    require(set(binding) == fields, "binding fields")
    require(binding["repository"] == REPOSITORY and binding["target"] == TARGET
            and binding["pr"] == 322, "target")
    for key in ("head", "main", "tree"):
        require(isinstance(binding[key], str) and re.fullmatch("[0-9a-f]{40}", binding[key]), "sha")
    for key in ("run", "attempt"):
        require(isinstance(binding[key], str) and re.fullmatch("[1-9][0-9]*", binding[key]), "run")
    require(0 <= len(patch) <= 2000000, "patch size")
    require(hashlib.sha256(patch).hexdigest() == binding["digest"], "patch digest")
    require(reconstructed_tree == binding["tree"], "tree mismatch")
    require(live == {"repository": REPOSITORY, "target": TARGET, "pr": 322,
                     "state": "open", "head": binding["head"], "main": binding["main"]}, "stale or foreign PR")
    # Caller must obtain this record from an independently authenticated
    # human approval source, never from model output or candidate artifacts.
    require(approval == binding, "approval mismatch")
    return {"ref": "refs/heads/" + TARGET, "expected_head": binding["head"],
            "parents": [binding["head"], binding["main"]], "tree": binding["tree"]}
