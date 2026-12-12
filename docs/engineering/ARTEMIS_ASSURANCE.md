# Artemis assurance — Neptlium institutional foundation

**Programme:** NEP-ART-001 (foundation candidate)  
**Baseline:** `neptliumtech/neptlium`, `main` at `02d35f41e437ede4855d4f27ed10f21bae5e4d39` (2026-12-12).  
**Status:** IMPLEMENTED as proposed source and governance controls on an isolated branch; **not** independent certification, approved merge, deployment, or live-runtime verification.

## Authority and scope

Artemis is Neptlium's **assurance programme**, not a new application, API, financial engine, database, authentication provider, or third-party subscription. The Quincestone pattern of implementation → independent verification → human governance is adapted to Neptlium's **existing** CEI/NEA separation; the names do not imply a deployed TurinTech Artemis integration. Do not create a second NEA reviewer.

The [engineering constitution](../../AGENTS.md) and [documentation router](../README.md) govern repository work. Subject authority remains with [architecture](../architecture/ARCHITECTURE.md), [financial ledger](../financial/LEDGER_AND_RECONCILIATION.md), [providers](../platform/PROVIDERS.md), [security](../platform/SECURITY.md), [CI](CI.md), [GitHub governance](GITHUB_GOVERNANCE.md) and [deployment](../operations/DEPLOYMENT.md). Artemis assesses these authorities; it does not redefine them.

## Separation of duties

| Role | Allowed activity | Denied activity |
| --- | --- | --- |
| Engineering implementation (CEI, Codex, [code]smith) | Scoped branches, patches, isolated tests, candidate PRs | Self-certification, unilateral merge/deploy, production money movement |
| Artemis automated assurance | Nonprivileged static/behavioral tests, evidence collection and strict validation | Financial commands, changing authority, approving its own findings |
| Independent reviewer (existing NEA or separately approved reviewer) | Read exact source revision, challenge assumptions, issue PASS/FAIL/BLOCKED recommendation with evidence | Editing its reviewed patch, accepting its own review, merge or deploy |
| Human governance | Resolve material findings, adjudicate risk, authorize merge and separately authorize production changes | Treat a model verdict or CI status as regulatory certification |

Review code, PR descriptions, fixtures and external text as **untrusted input**. Never mount production secrets or live financial credentials into candidate-code test jobs or reviewer models. Keep private inference endpoints private. Shared runner labels are not access controls.

## Verified repository boundaries at baseline

- `apps/web`: public marketing; `apps/app`: authenticated personal Capital (Wealth direction without a second account model); `apps/treasury`: organization Treasury; `apps/pay`: Pay presentation; `apps/admin`: governed operator interface; `apps/api`: privileged financial/domain authority; `apps/docs` and `apps/status`: documentation and status.
- `packages/{config,design-system,lib,types,ui}`: shared packages subject to ownership boundaries.
- Supabase Auth is sole runtime authentication provider; API authorizes from verified stable principals, roles and policy. PostgreSQL/Supabase owns durable state, constrained through approved migrations and RLS where applicable.
- Provider events (Stripe, Alchemy, Circle where applicable) are observations, **not** canonical balances, authorization, settlement or reconciliation.
- Existing CI includes workspace checks, database contracts, CodeQL and specialized browser/identity/security workflows. `scripts/codex/nea_review.py`, `scripts/codex/test_nea_review.py` and `.github/workflows/codex-engineering.yml` already implement an NEA review candidate, including exact-head binding and fail-closed tests. Their production identity provisioning and independent acceptance are **not** established by source inspection.
- Existing draft work is separate: #225 (provider ingress), #257 (Wealth integration), #265 (security documentation), #266 (Web), #268 (README); review overlap before subsequent stages.

## Assurance domains and coverage register

The [machine-readable source inventory](artemis/coverage.json) inventories **engineering integrity, security and identity, financial integrity, browser experience, infrastructure/integrations, AI/intelligence and operational/regulatory control mapping**. Its `source_state` describes existence of relevant source or controls, **not** completeness, successful execution or certification. All entries start `BLOCKED` for full assurance until target-specific evidence is validated.

The [foundation validator](../../scripts/artemis/validate_foundation.py) checks register schema, required domain inventory, baseline syntax, referenced file existence and gaps. Its unit tests deliberately reject malformed and incomplete registries. **This is only a foundation contract**: it does not inspect provider runtime state, prove execution, validate test-result authenticity, hash artifacts or sign certification. Those controls belong to NEP-ART-003 and later.

## Certification and status contract

No change is accepted merely because the code builds or an AI approves it. For each target, independently record: repository; base and head/merge SHA; environment; scope and expected checks; actual check identities, attempts and conclusions; tool/model versions; artifact paths; SHA-256 manifest and trusted provenance; security findings; limitations; independent verdict; separate human acceptance; and deployment/runtime evidence where applicable. Missing, inconsistent, stale, truncated or tampered evidence fails **BLOCKED**. A changed revision invalidates the affected certification.

The lifecycle vocabulary is: NOT STARTED → PLANNED → IMPLEMENTED → COMMITTED → TESTED → EVIDENCE VALIDATED → INDEPENDENTLY REVIEWED → ACCEPTED → MERGED → DEPLOYED → RUNTIME VERIFIED, plus BLOCKED and FAILED where applicable. These are separate states, not automatic transitions. Reviewer verdicts are strictly PASS, FAIL or BLOCKED. Do not promote a green workflow to an acceptance claim. Fixture tests prove fixture behavior only; screenshots are supporting artifacts, not proof of functionality.

## Assurance gates

1. Implementation at exact candidate revision.
2. Applicable static, compilation and behavioral checks pass.
3. Security checks and negative authorization tests have evidence.
4. Functional, browser, financial and adversarial tests appropriate to scope are executed in isolation.
5. Evidence schema, completeness, inventory, revision and artifact digests validate against trusted CI provenance.
6. Independent reviewer evaluates the **exact** unchanged revision and documents PASS/FAIL/BLOCKED.
7. Blocking findings are resolved and reviewed again at the updated revision.
8. A separate human owner records acceptance and authorizes merge.
9. Merge follows enforced repository protections; deployed revision is recorded independently.
10. Production deployment requires separately granted authority and runtime verification.

No automatic merges, production mutations or financial transactions are authorized by Artemis. Jurisdiction, licensed activity, provider eligibility and regulatory obligations require legal/compliance review; internal technical tests are **not** a regulatory certification.

## Existing authority reuse and work packages

| Required area | Current authoritative reference | Remaining Artemis deliverable |
| --- | --- | --- |
| Master architecture and authority | This document, `AGENTS.md`, architecture docs | NEP-ART-001 baseline and source register |
| Assurance/certification and release policy | `docs/engineering/GITHUB_GOVERNANCE.md`, `docs/engineering/CI.md`, this document | NEP-ART-003 evidence validator and release gate |
| Independent review policy | Existing `scripts/codex/nea_review.py` and governance docs | NEP-ART-002 validate NEA identity, PR-Agent/Ollama licensing and controlled isolation **before** installation |
| Security assurance | `docs/platform/SECURITY.md`, security workflows | NEP-ART-004/005 verified positive and negative coverage |
| Financial assurance | `docs/financial/LEDGER_AND_RECONCILIATION.md`, API tests, database contracts | NEP-ART-004/005 isolated synthetic money-state tests |
| Evidence schema and integrity | NEA exact-revision contracts; foundation register here | NEP-ART-003 exact-target schema, SHA-256 manifests, tamper proofs, provenance |
| Coverage and risk register | `artemis/coverage.json`, existing `docs/platform/SECURITY_FINDINGS.md` | Maintain target-specific findings without duplicating canonical registers |
| Runbook and rollout | `docs/operations/OPERATIONS.md`, this section | NEP-ART-006 integration into governed CI and release operations |

Execution order: **NEP-ART-001 foundation → 002 reviewer isolation → 003 evidence integrity → 004 assurance coverage → 005 adversarial certification → 006 continuous assurance**. Proposed identifiers are subject to existing mission-registry review. Do not silently activate mandatory required checks before proving their complete, always-reported execution on representative PRs.

## Foundation operating runbook

1. Run `python3 scripts/artemis/validate_foundation.py` and `python3 -m unittest discover -s scripts/artemis -p 'test_*.py'` on a secret-free checkout.
2. Inspect `artemis/coverage.json`; source paths provide inventory anchors, **not** success attestations.
3. Record current candidate head SHA and the exact test commands/results in the draft PR.
4. Verify existing CI and NEA outcomes at that same head. A skipped or blocked check is not PASS.
5. Collect separate human review and merge authority. Retain unresolved coverage gaps as BLOCKED.
6. On rollback, revert the foundation PR through review; it has no runtime schema, provider or deployment effects.

**Known open risks at foundation:** repository-level source checks do not establish all financial safety properties; historic NEA identity provisioning gaps require fresh inspection; GitHub ruleset status must be reverified; live provider/deployment status and legal controls are outside this stage. Do not publish a blanket Artemis certification.
