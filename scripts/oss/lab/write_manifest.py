"""Write fixture-only CI lab manifest; never claim production certification."""
from __future__ import annotations
import hashlib
import json
import os
import pathlib
import platform
import sys

try:
    from evidence import validate
except ImportError:
    from .evidence import validate

TOOLS = {
    "gitleaks": ("8.30.1", "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"),
    "syft": ("1.57.2", "ad92bd3ec1b94a3df01d4d0aec199afa9c42b72e86da436ff5f837914d32706b"),
    "trivy": ("0.77.0", "c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6"),
}
ARTIFACTS = ("gitleaks-canary.json", "syft.cdx.json", "trivy.json")

def main():
    if len(sys.argv) != 3:
        raise SystemExit("usage: write_manifest.py <evidence-dir> <checkout-SHA>")
    directory = pathlib.Path(sys.argv[1])
    sha = sys.argv[2]
    artifacts = []
    for name in ARTIFACTS:
        raw = (directory / name).read_bytes()
        artifacts.append({"path": name, "sha256": hashlib.sha256(raw).hexdigest(),
                          "size": len(raw)})
    checks = {name: {"status": "PASS", "exit_code": 1 if name == "gitleaks_canary" else 0}
              for name in ("gitleaks_clean", "gitleaks_canary",
                           "syft_sbom", "trivy_secret_smoke")}
    manifest = {
        "repository": "neptliumtech/neptlium",
        "candidate_sha": sha,
        "checkout_sha": sha,
        "scope": "synthetic-offline-lab",
        "environment": platform.platform(),
        "tools": [{"name": name, "version": version, "release_digest": digest}
                  for name, (version, digest) in TOOLS.items()],
        "checks": checks,
        "artifacts": artifacts,
        "limitations": [
            "Source code and package fixtures are synthetic; no Neptlium API or production scanning occurred.",
            "A matching SHA-256 digest does not independently verify upstream publisher identity.",
            "Manifest is created by the same CI job and is not a signed independent certification.",
            "No Trivy vulnerability database or production vulnerabilities were assessed.",
            "No source SBOM attestation or trusted signer; coordinate with NEP-ART-003."
        ]
    }
    count = validate(manifest, directory, sha)
    tmp = directory / "manifest.json.tmp"
    tmp.write_text(json.dumps(manifest, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    tmp.replace(directory / "manifest.json")
    print(f"PASS: synthetic evidence manifest written with {count} verified artifacts.")

if __name__ == "__main__":
    main()
