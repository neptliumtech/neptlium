# NEP-OSS-001/002 — Open-source technology intelligence and sovereignty assessment

**Investigation date:** 2026-12-12. **Canonical baseline:** `neptliumtech/neptlium:main` @ `02d35f41e437ede4855d4f27ed10f21bae5e4d39`. **Status:** SOURCE INVENTORY / PROVISIONAL RECOMMENDATIONS, **not** technology certification, completed upstream suite, live cost audit, or production approval. Associated machine-readable [technology register](technology-register.json) contains 44 entries (Artemis + 43 external projects), source commit anchors, provisional priority scores and per-technology blocks.

## 1. Current Neptlium architecture: observed versus unverified

**Source-confirmed architecture:** `AGENTS.md`, `docs/README.md`, `docs/architecture/ARCHITECTURE.md`, `docs/platform/PROVIDERS.md`, `docs/engineering/CI.md`, `docs/engineering/OPEN_SOURCE_REUSE.md`, `docs/financial/LEDGER_AND_RECONCILIATION.md`. Eight applications (`web`, `app`, `treasury`, `pay`, `admin`, `api`, `docs`, `status`) and five shared packages (`config`, `design-system`, `lib`, `types`, `ui`) live in a pnpm monorepo. The API owns privileged financial domain operations; Supabase Auth supplies identity; durable PostgreSQL/Supabase and migration/RLS contracts govern persistence. Stripe, Alchemy and Circle are provider infrastructure subject to explicit capability and evidence gates. GitHub Actions, Blacksmith runners, CodeQL, Playwright-based QA, Vitest, PostgreSQL contract tests and the NEA independent-review candidate are present.

**Financial source contracts:** the private double-entry ledger defines `ledger_accounts`, `ledger_entries`, `ledger_postings` and commit-time asset/network balancing constraints; API idempotency keys, provider-webhook inboxes, append-only corrections, reversals and reconciliation states are documented. This is **not** proof of applied production migrations, complete durable API wiring, healthy provider receipts, production balances, transaction throughput or resilience.

**Active engineering work:** draft [Artemis foundation PR #269](https://github.com/neptliumtech/neptlium/pull/269), [provider ingress #225](https://github.com/neptliumtech/neptlium/pull/225), [Wealth #257](https://github.com/neptliumtech/neptlium/pull/257), [security record #265](https://github.com/neptliumtech/neptlium/pull/265), [Web #266](https://github.com/neptliumtech/neptlium/pull/266) and [README #268](https://github.com/neptliumtech/neptlium/pull/268). Forty open PRs observed at baseline. Avoid overlap, especially Artemis #269 and existing `docs/engineering/OPEN_SOURCE_REUSE.md`. Historical PR descriptions are proposals, not present production authority.

**BLOCKED (not audited):** real infrastructure bills, full deployment inventory and live aliases, applied Dev/production DB migration ledger, CI rulesets/environments, complete third-party security-advisory history, backup restore capability and provider permissions. No verified zero-cost claim is possible.

## 2. Research method and evidence level

The official GitHub repository metadata for **43 external upstream candidates** was queried for project identity, default branch, reported SPDX identifier, push activity, archive status and language. Every external candidate was assigned the observed default-branch commit SHA in the [register](technology-register.json); those SHAs are **not** approved dependency pins, audited builds or a substitute for verifying release tags and notices. Directory/source-file inspection additionally covered selected system components. **No upstream clone, build, service start, image scan, dependency vulnerability resolution, running-memory measurement, self-hosting, financial transaction or benchmark was completed.** Local git access to GitHub was blocked by DNS; repository reads used connected GitHub metadata/source retrieval. Treat architecture descriptions beyond inspected files as proposals needing deeper upstream verification.

Three supplied locations required correction: PR-Agent now lives at `The-PR-Agent/pr-agent`, Presidio at `data-privacy-stack/presidio`, and the BookStack GitHub tree is a mirror with primary development on Codeberg. License metadata is a **triage signal**, not module-level legal clearance. In particular, CodeQL queries' metadata does not license every CodeQL product or service; Chatwoot, Metabase and Langfuse have mixed editions or licenses requiring per-directory audit; Grafana/Loki/Tempo/k6 have AGPL terms; GPL/AGPL/MPL/LGPL candidates require distribution/hosting and linking-specific review. Third-party model weights invoked by Ollama have separate licenses. License review must inspect each selected tagged release, embedded code, dependency notices and deployment obligations, with counsel for consequential questions.

## 3. Source-level architecture findings (inspected source anchors)

| System | Source inspected | Architectural insight | Neptlium adoption |
| --- | --- | --- | --- |
| TigerBeetle | `tigerbeetle/tigerbeetle/src/state_machine.zig`; `src/vsr`, `src/lsm`, `src/state_machine` | Deterministic ledger state machine with distinct account/transfer structures, replication and storage sublayers; concurrency and fault-model certification need executable tests. | **D**: study atomic transfers, pending/posting semantics and model-based failure injection. Do not add another authoritative ledger. |
| Formance | `formancehq/ledger/internal/domain`, `internal/storage`, `internal/application` | Domain/storage layering, typed failure handling, replay and audit code provide patterns for durable financial command rejection. | **D**: compare vocabulary and assertions against existing SQL ledger; no replacement. |
| Fineract | `apache/fineract/fineract-command-idempotency`, `fineract-accounting`, `fineract-account-transfer` | Large modular banking domain; first-party idempotency module separated from commands, audit and accounting. | **G/D**: complexity and regulated product scope do not justify introducing a core-banking backend; study contracts only. |
| Hyperswitch | `juspay/hyperswitch/crates/router`, `crates/scheduler`, `crates/hyperswitch_connectors`, `crates/storage_impl` | Router/connector/scheduler boundaries show replaceable payment orchestration and retry design. | **D** until multiple genuine payment processor requirements are proven; Stripe remains inside Neptlium's payment contract. |
| PR-Agent | `The-PR-Agent/pr-agent/pr_agent/config_security.py`, `pr_agent/git_providers`, `pr_agent/agent` | Repository configuration restricts sensitive host-only settings such as output sinks and prompt templates; reviewer inputs are an exfiltration and instruction-injection surface. | **F**: isolated read-only proof-of-concept, no host secrets, no automatic comment or merge privileges until authorized; does not replace NEA or human judgment. |
| Ollama | `ollama/ollama/server/routes.go`, `server/auth.go`, `llm`, `api`, `model` | HTTP inference/control surface, model runtime and distribution paths are separable. Observed cloud code reinforces that local versus remote inference must be explicitly enforced. | **F**: internal-only endpoint, pinned model license, no production credentials; CPU/GPU latency and output quality unbenchmarked. |
| OpenFGA | `openfga/openfga/pkg/server/check.go`, `pkg/server/authorization_models.go`, `pkg/storage` | Relationship-based checks backed by model/storage layer are distinct from identity proof and financial policy. | **D** then **B** only if authorization graph complexity merits another service; API must enforce the final decision. |
| OPA | `open-policy-agent/opa/server/authorizer`, `server/handlers`, `compile`, `bundle` | Policy-evaluation separation and versioned policy bundles can make decisions auditable, but evaluator output is not authenticated money-moving approval. | **D** initially; no client-authorized finance. |
| Temporal | `temporalio/temporal/service/history`, `service/matching`, `service/worker` | Distinct history/matching/worker responsibilities for durable orchestration; raises database, service, operations and recovery overhead. | **G** until a durable orchestration requirement exceeds existing outbox/inbox and DB jobs. |
| NATS | `nats-io/nats-server/server/jetstream.go`, `server/consumer.go`, `server/filestore.go` | Delivery, consumer state and persistence are distinct from business commit/ledger state; duplicate delivery must be handled. | **G** without demonstrated event throughput/operational gap. |
| Presidio | `data-privacy-stack/presidio/presidio-analyzer/presidio_analyzer/analyzer_engine.py` | Recognizer registry, NLP models, context-aware enhancement and score thresholds are configurable; detection is probabilistic and must fail safely. | **F**: synthetic PII evaluation; no assumption all secrets/PII will be detected. |
| Cosign | `sigstore/cosign/pkg/signature`, `pkg/oci`, `pkg/policy` | Signature, OCI and verification policy layers distinguish data digest from trusted provenance. | **A** after trusted CI signing identity and key custody design; begin with offline test artifacts. |
| Trivy / Syft | `aquasecurity/trivy/pkg`, `anchore/syft/pkg` | Vulnerability analysis and inventory/SBOM generation complement, not replace, CodeQL. | **A**: isolated reproducible scans and machine-readable artifacts through Artemis. |

A repository tree or source excerpt is **not** an execution proof. Detailed API/consistent-read and failure semantics must be corroborated with upstream tests and experiments before implementation.

## 4. Financial infrastructure: controlled comparison

| Concern | Existing Neptlium | TigerBeetle | Formance | Fineract | Hyperswitch |
| --- | --- | --- | --- | --- | --- |
| Purpose | API-owned financial truth via PostgreSQL double-entry | Dedicated transactional ledger engine | Programmable ledger | Broad banking-domain stack | Processor/checkout orchestration |
| Precision | Positive integer postings, asset/network-balanced constraints in documented migration | Integer account/transfer amounts | Ledger/account/transaction abstraction; inspect exact units/config | Product-specific banking precision rules | Currency-specific amount conversion; not Neptlium's canonical ledger |
| Consistency | DB transaction/constraint model; deployed migration unverified | State-machine replication, transfer consistency; operational proof pending | Backend/storage transaction behavior requires targeted verification | Banking modules, command idempotency; substantial scope | Processor state/retries; external settlement not equivalent to ledger |
| Replay/idempotency | API keys and provider inbox uniqueness documented; durable wiring still requires evidence | Transfer identity and pending flows to test | Replays and failure handling in source structure; test needed | Explicit idempotency module | Per-processor idempotency/retries require connector verification |
| Corrections | Append-only compensating/reversal postings required | Transfers/pending lifecycle; test correction representation | Transaction reversals require source/prototype assessment | Accounting adjustments | Payment refund/void/retry is not canonical reversal |
| Provider settlement | Evidence normalized, matched, posted and reconciled | Not a provider reconciliation service | Needs Neptlium matching/policy | Broad banking activities; not a plug-and-play match | Processor observations remain external evidence |
| Operational risk | Existing Postgres/Supabase already operated; restore and HA remain unverified | New clustered storage/protocol/ops expertise | New independent ledger DB/services | Major banking application and migration | Extra payment platform/control plane |
| Decision | **Preserve canonical ledger** | **Study; no migration** | **Study; no migration** | **Defer** | **Study; no activation** |

**Conditional migration criteria:** prove a reproducible deficiency in Neptlium's current ledger under synthetic contention/large-scale tests; define semantics and key mapping; demonstrate conservation/invariant proofs, dual-run shadow comparisons with no competing production writers, forward and reverse migration recovery, provider reconciliation, exact-cost/operations review, independent acceptance, legal review and separate human authorization. No such case is yet demonstrated.

## 5. Security and Artemis evidence pipeline

**Proposed nonprivileged sequence:** exact source SHA → secret scan (Gitleaks) → dependency/IaC/image scan (Trivy) → code queries (CodeQL/Semgrep as justified) → SBOM (Syft, SPDX/CycloneDX) → isolated browser/DAST (Playwright/axe and ZAP only on safe lab endpoints) → structured findings → artifact SHA-256 manifest → trusted signature verification (Cosign) → independent NEA assessment → distinct human acceptance.

Evidence schema target: repository, immutable base and candidate SHA, scope, expected tests, actual check IDs/run attempts, tool executable/version/database/rules digest, environment provenance, signed artifact hashes, finding severity and disposition, independent verdict, risk exceptions, approver and timestamp. Any source revision change invalidates the affected evidence; artifacts with missing/duplicate/mismatched entries must fail CLOSED. **Current NEP-OSS register is not itself that validator**; coordinate with NEP-ART-003 and avoid parallel evidence authorities.

Adversarial exercises required before trusted status: tampered SBOM, forged pass, stale head/base, incomplete expected check set, malformed SARIF, unsigned artifact, CI job with skipped result, prompt injection in PR description, PII sent to review model, failed authorization and invalid financial state transition. Capture both positive and negative outputs in isolated testing.

## 6. Infra and cost/sovereignty risks

| Candidate | First nonproduction deployment expectation | Operating-cost risk |
| --- | --- | --- |
| Gitleaks/Syft/Trivy | Existing CI workers, pinned binary/container and scheduled artifact retention | Runner minutes, scanner DB downloads, artifact storage, alert triage |
| OpenTelemetry Collector | Small isolated collector, sanitized traces and test endpoint; **no production collector yet** | Cardinality, sampled data volume, egress, storage and retention |
| Grafana/Prometheus/Loki/Tempo | Independent monitoring host(s) and secure data pipelines | High cardinality, storage IOPS, S3/object retention, backups, security patching and AGPL review |
| Ollama + PR-Agent | Dedicated isolated CPU/GPU instance and private API, nonprivileged PR read access | GPU reservation, RAM, context length, model quality, evaluation, maintenance and power |
| TigerBeetle/Fineract/Temporal | Multi-service or replicated database infrastructure and runbook | Dedicated ops personnel, availability testing, disaster recovery and migration |
| OpenTofu | Review-only state import and drift detection with per-resource permissions | State encryption, secrets exposure, locking, cloud provider limits, maintainer time |

**Total cost estimate:** BLOCKED. No verified provider bills, instance shape, volume, retention or on-call labor inputs. Produce scenario cost tables only after actual inventory and price inputs; do not equate no license fee with free hosting.

## 7. Adoption gates and roadmap

**NEP-OSS-001 (this branch):** inventory and source SHA metadata, architecture, risks, evidence gaps. **NEP-OSS-002:** verify tagged releases, licenses/notices, security advisories and exact core modules with independent review. **NEP-OSS-003:** isolate Gitleaks/Trivy/Syft/Cosign prototype with synthetic secrets and tampered artifacts; no CI promotion until test provenance succeeds. **NEP-OSS-004:** measure OpenTelemetry collector + chosen status/synthetic path with sanitized telemetry. **NEP-OSS-005:** evaluate OPA/OpenFGA and Presidio, private inference, policy-versus-execution separation. **NEP-OSS-006:** financial concurrency, conservation, retry and recovery experiments against synthetic local ledgers; no new source of truth. **NEP-OSS-007:** assess support/BI/ERP against current GitHub, Notion, Admin, customer-support needs. **NEP-OSS-008:** independent architecture and IP review. **NEP-OSS-009:** individually approved integration, rollback and ownership. **NEP-OSS-010:** exact-revision Artemis evidence and human release acceptance.

**Working policy:** Model A direct tool, B governed provider, C embedded, D architectural inspiration, E controlled fork, F independent operational system, G rejected/deferred. The register's single primary model is an initial decision, not approval. Source code and license must be examined before a model C/E choice; any model B involving finance requires separate financial authority approval.

**Review and rollback:** Every adoption PR must document exact tagged release/SHA, module/license, dependencies, threat model, bills, measured footprint, security exceptions, data flow, test commands, negative tests, owner and rollback plan. External vendor lock-in is checked against a tested removal/replace path. Do not enable auto-merges, self-certification, live monitoring claims, production migrations or money movement. If this research PR is withdrawn, simply close it or revert reviewed documentation; it has no runtime effect.

## 8. Outstanding evidence and next review questions

1. Reconcile exact runtime and applied SQL migration history, restore drill and financial invariant test coverage before any financial engine POC.
2. Decide whether a self-hosted PR reviewer would materially outperform the currently proposed NEA reviewer after controlled tests; do not expose Ollama privately through public ingress.
3. Pin/tag and inspect full licenses for all 43 upstreams; record releases and vulnerability status for shortlisted versions, not generic repo-level claims.
4. Obtain exact cloud invoices/resource inventories and synthetic-run measurements before financial cost scoring.
5. Independently challenge the register's provisional 0-100 rankings; scores are **triage**, not verified weighted acceptance decisions.

**Verdict: BLOCKED for technology adoption, independent certification and production activation; inventory/research candidate only.**
