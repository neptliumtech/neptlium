"""Experimental NEP-OSS-003 artifact-integrity contract (NOT a trusted certification).

Only validates locally produced, synthetic lab artifacts. Trusted CI provenance,
attested tool identity and independent review are separate NEP-ART-003 work.
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import re

SHA = re.compile(r"[0-9a-f]{40}\Z")
DIGEST = re.compile(r"[0-9a-f]{64}\Z")
EXPECTED_CHECKS = {"gitleaks_clean", "gitleaks_canary", "syft_sbom", "trivy_secret_smoke"}
EXPECTED_ARTIFACTS = {"gitleaks-canary.json", "syft.cdx.json", "trivy.json"}
EXPECTED_TOOLS = {"gitleaks", "syft", "trivy"}
FIELDS = {"repository", "candidate_sha", "checkout_sha", "scope", "environment",
          "tools", "checks", "artifacts", "limitations"}
class Blocked(ValueError):
    pass

def require(value: bool, message: str) -> None:
    if not value:
        raise Blocked(message)

def validate(manifest: object, root: pathlib.Path, expected_sha: str) -> int:
    require(type(manifest) is dict and set(manifest) == FIELDS, "manifest schema mismatch")
    require(type(expected_sha) is str and SHA.fullmatch(expected_sha) is not None,
            "invalid expected revision")
    require(manifest["repository"] == "neptliumtech/neptlium", "repository mismatch")
    require(manifest["candidate_sha"] == expected_sha
            and manifest["checkout_sha"] == expected_sha, "revision mismatch")
    require(manifest["scope"] == "synthetic-offline-lab", "scope mismatch")
    require(type(manifest["environment"]) is str and manifest["environment"].strip(),
            "missing environment")
    require(type(manifest["limitations"]) is list and manifest["limitations"]
            and all(type(x) is str and x.strip() for x in manifest["limitations"]),
            "limitations required")
    tools = manifest["tools"]
    require(type(tools) is list and len(tools) == 3
            and {x.get("name") for x in tools if type(x) is dict} == EXPECTED_TOOLS,
            "tool inventory mismatch")
    for item in tools:
        require(type(item) is dict and set(item) == {"name", "version", "release_digest"},
                "tool evidence malformed")
        require(type(item["version"]) is str and item["version"].strip(),
                "missing tool version")
        require(type(item["release_digest"]) is str
                and DIGEST.fullmatch(item["release_digest"]), "invalid binary digest")
    checks = manifest["checks"]
    require(type(checks) is dict and set(checks) == EXPECTED_CHECKS,
            "incomplete test inventory")
    for name, result in checks.items():
        require(type(result) is dict and set(result) == {"status", "exit_code"},
                "malformed test")
        require(result["status"] == "PASS", "failed test: " + name)
        code = 1 if name == "gitleaks_canary" else 0
        require(type(result["exit_code"]) is int and result["exit_code"] == code,
                "unexpected test exit: " + name)
    artifacts = manifest["artifacts"]
    require(type(artifacts) is list and len(artifacts) == 3
            and {x.get("path") for x in artifacts if type(x) is dict} == EXPECTED_ARTIFACTS,
            "artifact inventory mismatch")
    directory = root.resolve()
    for item in artifacts:
        require(type(item) is dict and set(item) == {"path", "sha256", "size"},
                "malformed artifact")
        require(type(item["sha256"]) is str and DIGEST.fullmatch(item["sha256"]),
                "invalid artifact digest")
        path = directory / item["path"]
        require(path.is_file() and not path.is_symlink() and path.resolve().parent == directory,
                "missing or unsafe artifact")
        raw = path.read_bytes()
        require(type(item["size"]) is int and item["size"] > 0
                and item["size"] == len(raw), "artifact size mismatch")
        require(hashlib.sha256(raw).hexdigest() == item["sha256"],
                "tampered artifact")
        try:
            data = json.loads(raw)
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise Blocked("malformed JSON artifact") from None
        if item["path"] == "gitleaks-canary.json":
            require(type(data) is list and len(data) >= 1
                    and any(x.get("RuleID") == "neptlium-synthetic-canary"
                            for x in data if type(x) is dict),
                    "canary not detected")
        if item["path"] == "syft.cdx.json":
            require(type(data) is dict and data.get("bomFormat") == "CycloneDX"
                    and type(data.get("components")) is list
                    and len(data["components"]) >= 1, "SBOM has no identified packages")
        if item["path"] == "trivy.json":
            require(type(data) is dict and type(data.get("SchemaVersion")) is int,
                    "invalid Trivy output")
    return len(artifacts)

if __name__ == "__main__":
    import sys
    try:
        manifest_path = pathlib.Path(sys.argv[1])
        sha = sys.argv[2]
        print("PASS: synthetic evidence files verified:",
              validate(json.loads(manifest_path.read_text()),
                       manifest_path.parent, sha))
    except (IndexError, OSError, json.JSONDecodeError, Blocked) as exc:
        print("BLOCKED: synthetic artifact contract rejected:", type(exc).__name__)
        sys.exit(1)
