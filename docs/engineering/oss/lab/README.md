# NEP-OSS-002/003 — Controlled source research and isolated security laboratory

**Baseline:** `neptliumtech/neptlium:main` @ `02d35f41e437ede4855d4f27ed10f21bae5e4d39`. **Parent investigation:** [technology register](../technology-register.json), [investigation narrative](../README.md). **Status:** experimental source changes in a draft PR; no automatic production promotion. This branch is based on NEP-OSS-001's pending branch, so it is **stacked**; evaluate and integrate its parent first, or carefully rebase.

## Upstream source and release observations

Official release metadata and tagged LICENSE files were inspected on 2026-12-12. The following AMD64 Linux release assets are used *only after a published SHA-256 digest match*. The recorded SHA-256 values are from release API metadata, not from a separately verified signature/attestation.

| Tool | Version | License source verified | Linux asset SHA-256 |
| --- | --- | --- | --- |
| Gitleaks | 8.30.1 | MIT (tagged LICENSE) | `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb` |
| Syft | 1.57.2 | Apache 2.0 (tagged LICENSE) | `ad92bd3ec1b94a3df01d4d0aec199afa9c42b72e86da436ff5f837914d32706b` |
| Trivy | 0.77.0 | Apache 2.0 (tagged LICENSE) | `c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6` |
| Cosign | 3.1.6 | Apache 2.0 (tagged LICENSE) | **Studied; not installed in this lab.** |

Gitleaks README states it is feature-complete and security-patch focused. That maintenance policy matters when selecting long-term scanning infrastructure; evaluate maintainers' newer alternatives separately rather than silently replacing the approved tool. Trivy has a vulnerability/secret/configuration/SBOM suite; here **only its local secret scanner** is run, not its vulnerability database. Syft enumerates packages and generates a CycloneDX SBOM; an SBOM is not a vulnerability assessment. Cosign's separate signature and OCI policy modules suggest a future independent attestation stage, but signing in the same untrusted PR job would not provide independent provenance.

**Reverse-engineering anchors:** `gitleaks/gitleaks` README and `config`; `anchore/syft` cataloger/packages; `aquasecurity/trivy/pkg` (secret/config/vulnerability modules); `sigstore/cosign/pkg/{signature,oci,policy}`. Inspected upstream source structure and command documentation, not complete code paths, performance profiles or threat models. Tool release tags and binary digests are recorded, but a maintainer provenance signature check is still missing.

## Laboratory design

`.github/workflows/oss-security-lab.yml` uses a secret-free Blacksmith worker. The job has only `contents: read`; no environment, privileged production credentials, checkout persistence, external source execution or provider integration. Each scanner archive is downloaded only from an exact upstream release URL and rejected if too large or SHA-256 mismatched. The binary is extracted by exact member name from a temporary directory; all tools and fixtures are discarded after execution.

Synthetic tests:
1. Clean folder returns no findings for custom canary rule.
2. Seeded dummy marker **must** trigger Gitleaks with expected exit code 1 and a JSON result referencing `neptlium-synthetic-canary`.
3. Package fixture generates a nonempty CycloneDX SBOM through Syft.
4. Trivy secret-only scan of a clean fixture yields parseable JSON with success exit code.
5. Manifest references exact `GITHUB_SHA`, test inventory, tool/version/asset hash and three artifact SHA-256 digests; malformed or tampered evidence is rejected.

The unit suite deliberately rejects incomplete checks, wrong source revision, forged PASS, unexpected tool, tampered or missing artifact, invalid SBOM and empty limitations. Tests operate on synthetic fixtures; even a passing CI run does **not** prove real code security.

## Installing and removing

Use GitHub Actions **only** on the isolated research branch or through a reviewed PR, with workflow-level read-only permissions. Do not add `pull_request_target`, `workflow_run` chaining, privileged runners, private registries, service-role secrets or production endpoints. On a trusted, network-enabled nonproduction Linux AMD64 worker:

```sh
python3 -m unittest discover -s scripts/oss/lab -p 'test_*.py' -v
GITHUB_SHA="$(git rev-parse HEAD)" python3 scripts/oss/lab/run_lab.py
```

The lab needs temporary internet access to fetch precisely pinned assets and may fail closed if rate limits/firewalls prevent it. Existing runner installs are left untouched. Temporary tools and synthetic fixtures self-delete; the separate 3-day evidence artifact must be allowed to expire or be deleted through approved GitHub controls.

## Evidence and limitations

The manifest is deliberately labeled `synthetic-offline-lab`. It binds a checkout SHA, expected test statuses, and artifact hashes; it does **not** use a trusted signer, prove GitHub workflow identity, provide hermetic runtime execution, establish security scanner completeness, or constitute Artemis independent acceptance. Coordinate evidence schema/signature work with [open Artemis PR #269](https://github.com/neptliumtech/neptlium/pull/269) and eventual NEP-ART-003 instead of defining a competing release certification. No financial data or provider APIs are accessed.

## Review/acceptance gates

- Verify upstream release/edition license notices and supply-chain provenance independently before allowing wider adoption.
- Confirm each artifact hash, canary finding and complete negative-test inventory against exact PR head, and no leaked dummy markers in permanent source.
- Inspect network and runner policy; external downloads in a PR job require authorization under the organization's runner trust model.
- Independently assess potential untrusted PR exposure, source-scope restrictions, run logs and artifact access.
- Only after review, propose separately whether Gitleaks/Syft/Trivy should run on actual Neptlium source in low-privilege CI.
- Keep `NEP-OSS-003` as **NOT CERTIFIED** until these gates pass. Nothing is merged or deployed automatically.
