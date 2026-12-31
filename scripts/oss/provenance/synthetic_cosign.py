"""Synthetic Cosign proof: ephemeral signing keys, exact digest, tamper rejection.

No signed production identity is asserted. This uses a deliberately transient
test key created and discarded within a GitHub-hosted runner.
"""
from __future__ import annotations

import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from urllib.request import urlopen

VERSION = "3.1.6"
URL = "https://github.com/sigstore/cosign/releases/download/v3.1.6/cosign-linux-amd64"
SHA256 = "318a99ade4156a0c4113aa983b46c0a0830fa7896a096c63121ee47b610a94c6"
MAX_BYTES = 160_000_000


def run(args: list[str], cwd: Path, env: dict[str, str], expected: int = 0) -> None:
    result = subprocess.run(args, cwd=cwd, env=env, capture_output=True, text=True, timeout=90)
    if result.returncode != expected:
        raise RuntimeError(f"unexpected exit for {Path(args[0]).name} {args[1]}: {result.returncode}")


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="neptlium-cosign-synthetic-") as tmp:
        root = Path(tmp)
        with urlopen(URL, timeout=50) as response:
            binary = response.read(MAX_BYTES + 1)
        if len(binary) == 0 or len(binary) > MAX_BYTES:
            raise RuntimeError("binary size rejected")
        if hashlib.sha256(binary).hexdigest() != SHA256:
            raise RuntimeError("release digest mismatch")
        cosign = root / "cosign"
        cosign.write_bytes(binary)
        cosign.chmod(0o700)
        run([str(cosign), "version"], root, os.environ.copy())
        env = {**os.environ, "COSIGN_PASSWORD": "neptlium-synthetic-disposable-only"}
        run([str(cosign), "generate-key-pair"], root, env)
        artifact = root / "fixture.json"
        artifact.write_text('{"environment":"synthetic","financial_authority":false}\n')
        # Key-based signing proves cryptographic integrity of a disposable test
        # artifact, not trusted CI/publisher/production provenance.
        run([str(cosign), "sign-blob", "--yes", "--key", "cosign.key",
             "--bundle", "fixture.sigstore.json", "fixture.json"], root, env)
        run([str(cosign), "verify-blob", "--key", "cosign.pub",
             "--bundle", "fixture.sigstore.json", "fixture.json"], root, env)
        artifact.write_text('{"environment":"tampered","financial_authority":false}\n')
        attempt = subprocess.run([str(cosign), "verify-blob", "--key", "cosign.pub",
            "--bundle", "fixture.sigstore.json", "fixture.json"], cwd=root,
            env=env, capture_output=True, timeout=90)
        if attempt.returncode == 0:
            raise RuntimeError("tampered artifact incorrectly verified")
        print("PASS: pinned binary digest, synthetic key sign and verification, altered artifact rejected")
        print("LIMIT: ephemeral signer is NOT trusted production CI provenance.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("BLOCKED: synthetic Cosign laboratory failed:", type(exc).__name__)
        sys.exit(1)
