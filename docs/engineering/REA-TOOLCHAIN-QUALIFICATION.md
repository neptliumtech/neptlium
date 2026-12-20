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
