# Documentation classification — 2026-09-24

This manifest records the convergence classification. `docs/README.md` is the navigation authority.

## Canonical current

Product constitution/hierarchy, platform architecture, authenticated Capital, design system, identity/access, Capital Account, Treasury, Allocation, Transfers, Ledger/Reconciliation, Providers, API, Admin Operations, Security, deployment architecture, Funding architecture, and the Capital/Treasury account boundary were reviewed as current authorities and are routed into subject directories in this convergence.

## Supporting current

`auth-email-templates.md`, engineering/deployment authorities introduced by PR #108, and security containment material are supporting documents. Financial-authority remediation records remain evidence for security continuity but are point-in-time operational records rather than evergreen product authority.

## Historical / superseded

`15_PRODUCTION_READINESS_AUDIT.md` explicitly identifies itself as point-in-time non-evergreen evidence. `17_PLATFORM_PRODUCT_AUDIT_2026-09-12.md` explicitly identifies itself as a historical engineering audit. `17_PRODUCT_FAMILY_PHASE_A.md` freezes a historical phase topology. `04_WEB_MARKETING_SYSTEM.md` and `marketing-design-system.md` explicitly state that they are deprecated/superseded as independent design authorities. Existing `docs/archive/**` files are historical by declaration.

## Security-sensitive evidence

The financial-authority-remediation Gate 04/Gate 05 records and security Gate 04/production-containment artifacts include production/security investigation detail. They remain repository evidence but are not general architecture authority. Credential values must never be copied into current documentation.

## Conflict handling

Chronology, phase number, or filename never establishes current authority. Current subject documents, source, tests, migrations, verified runtime evidence, and the root engineering constitution take precedence according to their domain.

## DOCS-01 routing decisions

| Classification   | Paths or concern                                                                                                                        | Handling                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Authoritative    | Root and Web `AGENTS.md`, then subject contracts routed through [the documentation index](README.md)                                    | Update the owning document when the decision changes.                                                                                      |
| Supporting       | Application/package READMEs, environment examples, workflow files, runbooks and operational evidence                                    | Use for setup or evidence in their stated scope. Source and exact-environment verification establish behavior.                             |
| Historical       | `docs/archive/**`, the prior Clerk cutover and safety records, and dated Web audits                                                     | Preserve evidence with its original revision and scope. The current [identity contract](platform/IDENTITY.md) governs authentication work. |
| Duplicated       | Numbered compatibility paths and repeated public hierarchies                                                                            | Keep legacy paths as pointers. Maintain current public architecture in the Web contract and route source.                                  |
| Obsolete         | Earlier direction to move customer authentication from Supabase Auth to Clerk                                                           | Current policy is documented in the root agent contract and identity authority. AUTH-00 owns source cleanup.                               |
| Missing evidence | Approved formal logo specifications, individual media provenance and applicable permissions, and browser evidence for theme convergence | Record verified evidence with the relevant asset, design or release contract.                                                              |

For new documentation, link to the owning authority and label dated evidence with its revision and environment. Give implementation references and reproducible verification steps. Record unavailable runtime or approval evidence explicitly. Update affected relative links when moving files.
