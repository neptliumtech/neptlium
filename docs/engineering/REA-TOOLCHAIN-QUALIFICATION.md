# REA toolchain qualification (NPT-ENG-REA-001A)

Prerequisite for issue #312 and PR #313. No live audit, source-editing, publication,
merge, provider access, production activation or credential grants are enabled here.
The existing independent NEA and release controls remain authoritative.

The eight immutable manifests are deliberately partitioned alongside the complete
qualification installer and launcher, so the independent reviewer can inspect the
actual acquisition and execution call sites inside its bounded review packet.

## Acquisition and launch contract

- `.github/workflows/rea-toolchain-qualification.yml` starts on the same-repository
  PR's exact head, first attempt only, with read-only repository permission,
  pinned checkout/upload actions, no environment or provider secrets, and checkout
  credential persistence disabled. It does not use a candidate's report or prompt.
- `scripts/codex/rea_toolchain.py` pulls digest-pinned official Node and Python
  images for Linux amd64. The Python image index is the official Python
  3.12.16-bookworm image at
  https://hub.docker.com/layers/library/python/3.12-bookworm/images/
  (index digest is pinned in the source, never a mutable tag).
  No repository mount, runner credentials or control file is passed to tools.
- Installation uses the staged exact manifests in disposable containers with
  public-registry networking, a clean environment, non-root UID, dropped
  capabilities, read-only container root, and confined writable tool/scratch
  directories. npm uses `ci --ignore-scripts --omit=optional --engine-strict`.
  The REA archive is downloaded directly from the npm registry and SHA-512
  checked before installation; its exact locked integrity is independently
  verified afterwards. Optional Frida is explicitly required absent. Python pip
  build dependencies are individually hash-pinned binary wheels, followed by
  hash-pinned runtime artifacts with build isolation disabled and pip check.
  Each pip download report must reconcile exactly to the declared hashes and
  versions. Package build code, if any, executes only in the credential-free
  installation boundary.
- Every launch uses a fresh network-none container, immutable tool/input mounts,
  and its own scratch directory. The Node probe checks absence of inherited
  credentials and network interfaces and attempts denied writes. Actual REA
  static analysis parses one fixed synthetic JavaScript fixture. pnpm, TypeScript,
  and TypeScript language server launch and validate exact versions. A copy
  of the pinned Node binary and npm runtime supports Serena in the pinned Python
  image, with both actual versions checked and npm offline. Serena's
  MCP client performs only initialization and navigation of fixed synthetic
  TypeScript files; it must identify the defining symbol and referencing file
  and leave source bytes unchanged.

## Evidence and acceptance

The hosted workflow uploads only a bounded JSON report containing the exact PR
head, run, attempt, input Git blobs and SHA-256 values, image identifiers, actual
runtime versions, Python artifact hashes, REA parse evidence, the Frida absence
check, and actual Serena symbol/reference proof. A report is valid only when
the exact first-attempt run succeeded and its artifact digest and binding are
verified. Candidate-authored claims alone are not acceptance evidence.

No qualification result is assumed in advance. After qualification succeeds and
is independently accepted, reconcile the dependent #313 implementation to use
the reviewed installer/launcher contract and repeat its full functional,
security, exact-head independent and live trusted-main acceptance checks.

### Verified qualification checkpoint — 20 December 2026

The first successful qualification was run
[50628151235/1](https://github.com/neptliumtech/neptlium/actions/runs/50628151235)
on exact head `1e5905310d5c8cd4ac07714ca1c649ac1c2bf8a9`. The qualification
job and artifact upload succeeded. GitHub artifact ID 17366584064, ZIP SHA-256
`c017e1c0d380942f23ef0f60e5652034b9a8bb6e684cd615ca9b45201d69d038`.
The archive was downloaded and hashed against the GitHub artifact metadata;
the single report inside has SHA-256
`271ae744f00d8d89a30c7c68bb6d2f300ac4a5f04edf0bcacaa2fe33e2b421a5`.
The original report bytes are attached as
[REA-TOOLCHAIN-EVIDENCE.json](REA-TOOLCHAIN-EVIDENCE.json).

The report binds all eleven executable/workflow/test/lock inputs to their
Git blob IDs and SHA-256 values. Every bound input was checked against the
local candidate source bytes. The proof recorded Node v24.22.1, npm 11.19.1,
Python 3.12.16, pip 25.0.1, pnpm 11.9.0, TypeScript 5.9.3, TypeScript
language server 5.1.3, REA 7.0.0 and Serena 2.1.0. Three build-distribution
and 74 runtime-distribution Python hashes were reconciled, plus the REA archive
integrity, omission of optional native Frida, and disabled npm lifecycle
scripts. Actual network-disabled REA parsing and Serena navigation succeeded.
The synthetic TypeScript definition and reference were resolved and source
bytes remained unchanged.

This attachment documents an earlier exact proof head, not a self-referential
claim about the commit adding the report. Only this documentation and the
unchanged report bytes are added after the proof; every executable and lock
input named in the attachment remains identical. The PR's exact new head must
also pass the qualification workflow. Independent acceptance, integration
into the live remediation workflow, and production release are not implied.

The prior lock-only review's pnpm hunk discrepancy was checked against the
actual bound review archive (run 50620713152/1): the diff declared 31 added
lines, had 31 added lines, and reconstructed the 31-line lockfile exactly.
The lock has not been altered to accommodate that unreproduced claim.
