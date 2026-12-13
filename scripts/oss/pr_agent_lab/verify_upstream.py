"""Read-only source and license probe for a pinned upstream PR-Agent release.

This does NOT install upstream dependencies, execute upstream code, invoke any
model, access real GitHub pull-request diffs, or certify an AI review.
"""
from __future__ import annotations

import hashlib
import io
import json
import pathlib
import re
import tarfile
import urllib.request

UPSTREAM = "The-PR-Agent/pr-agent"
TAG = "v0.51.0"
COMMIT = "e34269a5faca6de7c5ef29b0a8eee417ee3019d0"
URL = f"https://codeload.github.com/{UPSTREAM}/tar.gz/{COMMIT}"
MAX_ARCHIVE = 45 * 1024 * 1024
MAX_FILE = 600 * 1024
FILES = (
    "LICENSE", "pr_agent/agent/command_registry.py",
    "pr_agent/settings/configuration.toml", "docs/docs/commands/review.md",
    "docs/docs/installation/github.md", "pyproject.toml",
)


def inspect_archive(raw: bytes) -> dict:
    if not 0 < len(raw) <= MAX_ARCHIVE:
        raise ValueError("invalid source archive size")
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tar:
        members = tar.getmembers()
        if len(members) > 20000:
            raise ValueError("too many archive members")
        paths = {}
        for member in members:
            if not member.isfile() or member.size > MAX_FILE:
                continue
            parts = pathlib.PurePosixPath(member.name).parts
            if len(parts) < 2 or not parts[0].startswith("pr-agent-"):
                continue
            rel = "/".join(parts[1:])
            if rel in FILES:
                if rel in paths:
                    raise ValueError("ambiguous duplicate source path")
                handle = tar.extractfile(member)
                if handle is None:
                    raise ValueError("unreadable source member")
                paths[rel] = handle.read(MAX_FILE + 1).decode("utf-8")
        if set(paths) != set(FILES):
            raise ValueError("missing expected upstream source: "
                             + repr(sorted(set(FILES) - set(paths))))
    license_text = paths["LICENSE"]
    config = paths["pr_agent/settings/configuration.toml"]
    registry = paths["pr_agent/agent/command_registry.py"]
    docs = paths["docs/docs/commands/review.md"]
    github = paths["docs/docs/installation/github.md"]
    if not license_text.startswith("MIT License"):
        raise ValueError("license is not expected MIT")
    if not re.search(r"(?m)^enable_auto_approval\s*=\s*false\b", config):
        raise ValueError("unsafe upstream auto approval baseline")
    if not re.search(r"(?m)^repo_context_from_default_branch\s*=\s*true\b", config):
        raise ValueError("upstream default branch context is not trusted")
    if '"review"' not in registry and "'review'" not in registry:
        raise ValueError("review command was not found in registry")
    if "--json-output" not in docs or "failed_chunks" not in docs:
        raise ValueError("review coverage JSON contract not found")
    if "pull_request_target" not in github or "GITHUB_TOKEN" not in github:
        raise ValueError("GitHub integration documentation missing")
    project = paths["pyproject.toml"]
    declared = re.search(r'(?m)^version\s*=\s*"([^"]+)"', project)
    if not declared:
        raise ValueError("upstream project version declaration missing")
    return {
        "upstream": UPSTREAM, "tag": TAG, "commit_sha": COMMIT,
        "archive_sha256": hashlib.sha256(raw).hexdigest(),
        "checked_files": list(FILES),
        "declared_pyproject_version": declared.group(1),
        "tag_matches_pyproject": TAG.removeprefix("v") == declared.group(1),
        "license": "MIT", "auto_approval_default": False,
        "review_cli_json_evidence_available": True,
        "source_only": True, "live_model_executed": False,
        "verdict": "SOURCE_COMPATIBILITY_CHECK_PASSED_NOT_AI_REVIEW",
    }


def main() -> None:
    req = urllib.request.Request(URL, headers={
        "User-Agent": "neptlium-oss-isolated-review-lab",
        "Accept": "application/octet-stream",
    })
    with urllib.request.urlopen(req, timeout=35) as response:
        raw = response.read(MAX_ARCHIVE + 1)
    result = inspect_archive(raw)
    out = pathlib.Path("pr-agent-lab-evidence.json")
    out.write_text(json.dumps(result, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
