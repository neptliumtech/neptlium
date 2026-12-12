"""Run pinned, synthetic-only Gitleaks/Syft/Trivy evaluation.

Do not scan repository secrets, execute upstream build scripts or connect to
production. All downloads are checksum-verified before execution.
"""
from __future__ import annotations

import hashlib
import json
import os
import pathlib
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

RELEASES = {
    "gitleaks": (
        "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz",
        "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"),
    "syft": (
        "https://github.com/anchore/syft/releases/download/v1.57.2/syft_1.57.2_linux_amd64.tar.gz",
        "ad92bd3ec1b94a3df01d4d0aec199afa9c42b72e86da436ff5f837914d32706b"),
    "trivy": (
        "https://github.com/aquasecurity/trivy/releases/download/v0.77.0/trivy_0.77.0_Linux-64bit.tar.gz",
        "c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6"),
}
MAX_DOWNLOAD = 90 * 1024 * 1024

def run(args: list[str], *, expected: int = 0) -> None:
    proc = subprocess.run(args, capture_output=True, text=True, timeout=90)
    if proc.returncode != expected:
        print("BLOCKED: expected exit code was not observed:", args[0], proc.returncode)
        if pathlib.Path(args[0]).name.startswith("python"):
            print("Manifest validation (synthetic data only):", (proc.stdout + proc.stderr)[-900:])
        raise RuntimeError("scanner test failed")

def install(name: str, directory: pathlib.Path) -> pathlib.Path:
    url, digest = RELEASES[name]
    with urllib.request.urlopen(url, timeout=45) as response:
        raw = response.read(MAX_DOWNLOAD + 1)
    if len(raw) > MAX_DOWNLOAD or hashlib.sha256(raw).hexdigest() != digest:
        raise RuntimeError("release asset digest or size rejected")
    archive = directory / (name + ".tar.gz")
    archive.write_bytes(raw)
    with tarfile.open(archive, "r:gz") as tar:
        members = [m for m in tar.getmembers()
                   if m.name.lstrip("./") == name and m.isfile() and m.size < 200_000_000]
        if len(members) != 1:
            raise RuntimeError("unexpected binary archive structure")
        fd = tar.extractfile(members[0])
        if fd is None:
            raise RuntimeError("unreadable archive")
        target = directory / name
        with target.open("wb") as output:
            while chunk := fd.read(1024 * 1024):
                output.write(chunk)
    target.chmod(0o700)
    return target

def main() -> None:
    sha = os.environ.get("OSS_HEAD_SHA") or os.environ.get("GITHUB_SHA", "")
    if len(sha) != 40 or any(c not in "0123456789abcdef" for c in sha):
        raise RuntimeError("require exact GitHub candidate SHA")
    with tempfile.TemporaryDirectory(prefix="neptlium-oss-lab-") as temp:
        work = pathlib.Path(temp)
        bin_dir = work / "tools"
        bin_dir.mkdir()
        bin_paths = {name: install(name, bin_dir) for name in RELEASES}
        clean = work / "clean"
        seeded = work / "seeded"
        clean.mkdir()
        seeded.mkdir()
        # All values below are deliberately invalid, locally synthesized test strings.
        canary = "neptlium-canary-" + ("X" * 32)
        (clean / "note.txt").write_text("Fixture only; no credentials.\n")
        (seeded / "canary.txt").write_text("TEST_TOKEN=" + canary + "\n")
        rules = work / "synthetic.toml"
        rules.write_text("[[rules]]\nid = \"neptlium-synthetic-canary\"\n"
                         "description = \"synthetic sentinel only\"\n"
                         "regex = \'neptlium-canary-[A-Z]{32}\'\n")
        output = pathlib.Path(os.environ.get("RUNNER_TEMP", temp)) / "neptlium-oss-evidence"
        output.mkdir(parents=True, exist_ok=True)
        run([str(bin_paths["gitleaks"]), "dir", "--config", str(rules),
             "--redact", "--no-banner", str(clean)])
        run([str(bin_paths["gitleaks"]), "dir", "--config", str(rules),
             "--redact", "--no-banner", "--report-format", "json",
             "--report-path", str(output / "gitleaks-canary.json"), str(seeded)], expected=1)
        pkg = work / "pkg"
        pkg.mkdir()
        (pkg / "package.json").write_text(json.dumps(
            {"name": "neptlium-synthetic-oss-fixture", "version": "0.0.1",
             "description": "Synthetic test package only", "license": "MIT"}))
        dependency = pkg / "node_modules" / "neptlium-synthetic-dependency"
        dependency.mkdir(parents=True)
        (dependency / "package.json").write_text(json.dumps(
            {"name": "neptlium-synthetic-dependency", "version": "1.0.0", "license": "MIT"}))
        (pkg / "package-lock.json").write_text(json.dumps({
            "name": "neptlium-synthetic-oss-fixture", "version": "0.0.1",
            "lockfileVersion": 3, "requires": True,
            "packages": {"": {"name": "neptlium-synthetic-oss-fixture", "version": "0.0.1"},
                         "node_modules/neptlium-synthetic-dependency":
                         {"version": "1.0.0", "license": "MIT"}}}))
        run([str(bin_paths["syft"]), "dir:" + str(pkg),
             "-o", "cyclonedx-json=" + str(output / "syft.cdx.json")])
        run([str(bin_paths["trivy"]), "fs", "--scanners", "secret",
             "--skip-db-update", "--format", "json",
             "--output", str(output / "trivy.json"), str(clean)])
        run([sys.executable, str(pathlib.Path(__file__).with_name("write_manifest.py")),
             str(output), sha])
        print("PASS: isolated lab completed; produced synthetic-only evidence")

if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        print("BLOCKED: isolated lab could not complete:", type(error).__name__)
        sys.exit(1)
