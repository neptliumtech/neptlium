# Neptlium

**Capital, intelligently managed.**

Neptlium is a solutions-led financial technology company building intelligent financial infrastructure for individuals and organizations. Our mission is to help people understand what they own, decide how to allocate capital and carry out authorized decisions with a record they can verify.

> Every movement has authority. Every position has evidence.

Our vision is one financial operating environment that can grow from a personal portfolio to an institution with multiple decision makers. The measure of that growth is whether a customer, an operator and an independent reviewer can each explain a position, the decisions behind it and any uncertainty that remains.

[Neptlium](https://neptlium.com) · [Product boundaries](#product-boundaries) · [Architecture](#platform-architecture) · [Engineering charter](#engineering-charter) · [Documentation](#documentation-authority)

## Institutional mandate

Neptlium’s strategy connects research, portfolio analysis and liquidity management with execution where authorized. Our priorities are to make financial information useful at any scale, preserve ownership across providers, build durable commercial relationships and expand only where we can support customers through failure, dispute and recovery. We reuse proven services where they fit and retain control over policy, financial records and reconciliation.

This charter records enduring direction and release requirements. The [documentation index](docs/README.md) identifies the authoritative sources for detailed decisions. **Current** describes evidenced behavior within a stated scope. **Transition** distinguishes approved direction from existing contracts. **Target** describes conditional capability. A source path alone cannot establish live service or eligibility. For availability, consult the [capability registry](docs/platform/CAPABILITIES.md) together with authorized evidence for the specific environment, customer, activity and jurisdiction.

## Product boundaries

### One identity, distinct owners

**Neptlium Wealth** is the intended customer-facing name for the authenticated individual experience in `apps/app`. Its scope for individuals and professionals managing their own assets includes account setup, portfolio and company research, allocation scenarios, activity, statements, security, membership and support. Family wealth features would require explicit access rights and separate approval.

**Neptlium Capital** is the personal financial domain beneath Wealth. Capital Account is the workspace for funding, movement and balances. The [product hierarchy](docs/product/HIERARCHY.md) and [product types](packages/types/src/product-family.ts) govern technical naming. During the naming transition, references to Capital in the individual application identify the same product. Preserve the `capital` key, routes, models, API contracts, database identifiers, ownership and ledger history. Wealth requires no second application or account.

**[Neptlium Treasury](docs/product/TREASURY.md)** is the organizational experience for businesses, finance teams and other organizations. Its remit covers liquidity, reserves, commitments, counterparties, receivables, payment policy, approvals and reporting. An operator acts for an organization under a specific mandate. A person who also uses Wealth must switch context explicitly. Personal funds, organization assets and permissions remain separate under the [account boundaries](docs/product/ACCOUNT_BOUNDARIES.md).

**[Neptlium Pay](docs/product/PAY.md)** owns the experience for paying, requesting payment, sharing links and inspecting records. A link is a way to present a request. Collection, refunds and settlement require their own server decisions and evidence. A payer viewing a link gains no access to the recipient’s account.

**Neptlium One** brings operational intelligence into [Admin](docs/operations/ADMIN.md). The executive overview supports investigation of service health, approvals, exceptions and audit evidence. Extending One into wider internal operations requires separate approval. Opening a panel or changing an internal status cannot execute a payment.

### Participants and expansion

The [implemented surfaces](docs/product/SURFACES.md) cover individual account journeys, organization views, payment presentation, operator review and public information for visitors and developers. Show organization data only when verified membership and authoritative records support it. Keep payment collection unavailable until the full payment path has been verified and authorized.

**Neptlium Institutional** is a planned direction for funds, family offices, asset managers and other institutional operators. Enterprise and institutional access depends on contracted account structures, delegated mandates, reporting, audit, service commitments and integration controls. Financial partners must be approved for each activity and market. Technology partners require scoped interfaces, data-use terms and operational support. Neither relationship grants general access to customer assets.

**Neptlium Infrastructure** groups Pay, the API, developer documentation and service status. Portfolio intelligence, wallets, membership and authorization are shared capabilities with explicit owners. Developers should be able to establish which operations a contract permits, how it fails and how to reconcile a request before integrating it.

## Membership and commercial policy

The approved annual membership design comprises **Essential**, **Premium**, **Private**, **Signature** and **Institutional**. Essential is the free tier. Institutional terms are negotiated by contract. Product and commercial owners must approve and version prices, currencies, benefits, limits, eligibility and activation decisions in a commercial specification before use. Listing a tier here creates no offer, subscription, feature grant or investment right.

1. **Before consent**, disclose the seller, service, total cost, taxes, renewal, cancellation, refund terms and material restrictions. Record the accepted terms and effective version. Keep unapproved benefits out of purchase journeys.
2. **At billing**, keep subscriptions, invoices, collections, credits and disputes separate from customer capital. Authenticate provider events, match them to the correct customer and contract, and reconcile charges and refunds to commercial records.
3. **Before granting access**, the API must verify an effective grant for the owner, feature, period and policy. A paid invoice, legacy plan value or missing record cannot establish a grant, including Essential. Record changes, suspension, expiry and revocation. Recheck access after changes.
4. **On cancellation**, preserve lawful access to records, security, support and eligible customer funds. Never require payment to unlock verification or a payout.

Technology services, enterprise contracts and metered API access require approved terms, usage evidence and billing controls. Revenue from financial services or provider arrangements requires separate authority for the activity, transparent fees, conflict disclosures and auditable allocation. Membership revenue must never be treated as investment capital. An [investment proposal](docs/financial/INVESTMENT_ORDER_ENROLLMENT.md) requires its own eligibility, offering and execution review.

## Platform architecture

The [logical architecture](docs/architecture/ARCHITECTURE.md) assigns responsibility independently of deployment topology.

```text
 Individual        Organization        Payer          Operator
 Wealth            Treasury            Pay            One / Admin
     |                 |                |                  |
     +-----------------+----------------+------------------+
                             |
                  Neptlium API and policy <--- Supabase Auth
                             |
           +-----------------+--------------------+
           |                 |                    |
    Capital and       Billing and          Research and
    treasury domains  entitlements         analytics
           |                 |                    |
           +-------- scoped data contracts -------+
                             |
              Domain services and repositories
                 |                        |
      PostgreSQL records,         Domain adapters
      ledger, inbox, audit          and evidence
                                          |
                                   External systems
```

Commands pass through the owning domain before reaching an adapter. Incoming evidence returns through validation and matching. Each domain controls its own writes. An analytics reader cannot post to the ledger.

### Repository and deployment boundaries

The pnpm and Turborepo workspace contains TypeScript applications, Next.js and React interfaces, and a Node.js API. The [surface inventory](docs/product/SURFACES.md) identifies entry points. The [deployment architecture](docs/operations/DEPLOYMENT_ARCHITECTURE.md) and [Vercel contract](docs/operations/VERCEL.md) own deployment topology.

| Application     | Responsibility                                                                             |
| --------------- | ------------------------------------------------------------------------------------------ |
| `apps/web`      | Public institutional presence, solution discovery, editorial content and disclosures       |
| `apps/app`      | Authenticated individual experience over Capital                                           |
| `apps/treasury` | Organization context, liquidity and policy views                                           |
| `apps/pay`      | Payment intent and collection presentation                                                 |
| `apps/admin`    | Restricted operations, Neptlium One and audit review                                       |
| `apps/api`      | Verified principals, commands, policy, durable state, provider adapters and reconciliation |
| `apps/docs`     | Developer guidance and published contract explanations                                     |
| `apps/status`   | Public service and incident communication backed by verified observations                  |

In `packages/`, `ui` owns shared components and runtime tokens, `design-system` supplies compatibility styles, `types` carries shared contracts, `lib` provides reusable utilities and `config` provides shared configuration. Keep domain-specific behavior with its owner. [Supabase](supabase/README.md) houses PostgreSQL migration history and database verification assets.

The [API](docs/architecture/API.md) must expose versioned contracts with explicit ownership, precision, error semantics and compatibility rules. Publish change and deprecation rules. Use scoped service identities, bounded requests, pagination and backpressure. Scale readers and workers without weakening transaction boundaries. Isolate provider failures, trace requests across asynchronous work and preserve the ability to replace an adapter without changing customer identity or financial history.

## Financial integrity

The [Capital Account](docs/financial/CAPITAL_ACCOUNT.md) gives customers a view of balances and activity. Shared wallet infrastructure should bind each instruction, address and destination to an owner, asset, network, purpose and environment. Custody, address issuance and signing each require an approved boundary. Possession of an address, a browser session or a deployment credential establishes none of those rights.

### From intent to reconciliation

The following rules govern each [funding](docs/financial/FUNDING.md), [transfer](docs/financial/TRANSFERS.md), [payment](docs/financial/PAYMENTS.md) and [execution](docs/financial/EXECUTION.md) path. Each requires separate approval.

1. **Identify the instruction.** Record the principal, owner, account, amount, unit, destination and business reference. Bind an idempotency key to the owner, operation and request digest. Return the recorded result on a valid retry and reject conflicting reuse.
2. **Authorize and reserve.** Validate eligibility, limits, risk, available funds, beneficiaries and required approvals. Separate initiation from approval where policy requires. Protect holds and changes of state with database constraints and concurrency controls. Reject a stale decision.
3. **Submit once per authorized attempt.** Persist intent before external work. Keep approval, submission and acknowledgement distinct. After an ambiguous timeout, query and reconcile the original attempt before permitting another. Never infer failure from silence.
4. **Verify evidence.** Authenticate webhook signatures against the original bytes. Check freshness, account, environment and event identity. Record a durable inbox entry, detect replay and quarantine conflicting payloads. Handle late, duplicate and out-of-order delivery. Prevent concurrent or expired workers from applying a second effect.
5. **Post under the [ledger contract](docs/financial/LEDGER_AND_RECONCILIATION.md).** Use exact integer minor or atomic units with explicit precision. Balance double-entry postings by asset and network. Commit linked internal transitions atomically, preserve append-only history and correct errors with attributable reversals or compensating entries.
6. **Establish settlement and reconcile.** Match external records to the instruction, fees, postings and finality rules. Separate settled from reconciled amounts. Investigate unmatched items, failed withdrawals, partial fills, refunds, disputes and chain reorganizations. Restrict uncertain availability until discrepancies are resolved. Retain evidence for safe recovery and audit.

For example, generating deposit instructions does not establish receipt. If an observation arrives twice, both deliveries must lead to at most one economic effect. If ownership cannot be established, hold the exception for investigation. A matching amount alone cannot justify a credit.

### Positions and reporting

Only authorized Neptlium records establish [canonical balances](docs/financial/CANONICAL_BALANCES.md). Clients must distinguish unavailable or uninitialized data from verified zero and show available, reserved, committed, restricted and pending amounts separately. A provider balance, browser cache or success page cannot establish spendable funds.

Portfolio views must distinguish recorded positions from valuations, research and [proposed allocations](docs/financial/ALLOCATION.md). An investment workflow needs separate authority for proposal, order, reservation, execution, fills, settlement and position updates. Reports must identify the owner, period, valuation sources, currency, cut-off and unresolved exceptions. Reproduce totals from underlying entries and retain the reason for each correction.

## Provider and regulatory boundaries

The [provider contract](docs/platform/PROVIDERS.md) keeps domain semantics under Neptlium control. A provider can attest to an external event. Neptlium must validate that evidence and determine its internal consequence. Normalize errors and evidence inside the owning adapter. Disclose provider identity where material to customer rights, obligations or recovery.

- **Stripe** is the primary direction for commercial payments. The [webhook handler](apps/api/src/stripe-webhook.ts) distinguishes subscription events from other evidence. Billing integration grants no customer funding authority. Stripe Treasury, Issuing, embedded financial accounts, Global Payouts, stablecoin services and investment deposits each require separate review and activation.
- **Alchemy** is the primary direction for blockchain connectivity and [observation](apps/api/src/alchemy-observation.ts). Validate the network, asset contract, receipt, log identity, confirmations and reorganization risk. RPC access and event delivery confer no signing, custody, execution or posting rights.
- **Supabase** provides the identity and database foundations. **Vercel** supports application deployment. **GitHub**, **Blacksmith** and the **OpenAI API** support governed engineering workflows. None can grant a customer financial permission.

For each provider capability, establish provider availability, eligibility of the exact account, approval of the integration, implementation evidence, verified operational readiness, legal and contractual authorization, then explicit production activation. Record each determination separately. Expired, missing or contradictory evidence closes the affected path.

### Market entry and customer protection

Before offering a service, establish the responsible entity, customer class, jurisdictions, flow of funds and regulated roles. Qualified legal and compliance owners must assess banking, custody, payments, money transmission, investment services, securities, advice, consumer protection, privacy, cross-border restrictions and provider terms. Keep regulated activity unavailable until its permissions, controls and disclosures are documented and approved.

Apply required customer and business verification (KYC and KYB), beneficial ownership checks, sanctions screening, financial crime and anti-money laundering controls, transaction monitoring and escalation. Review advertising, risk disclosures, fees, complaints, redress and recordkeeping for each market. Reassess when the product, partner, customer population or law changes.

This charter asserts no status as a licensed bank, broker-dealer, investment adviser, custodian, money transmitter or other regulated institution. It offers no investment, legal, tax or financial advice and implies no deposit insurance, investment protection, guaranteed return or universal availability.

## Identity, security and data

[Supabase Auth](docs/platform/IDENTITY.md) is the sole authentication and session authority. The API verifies the session and resolves its subject to a stable Neptlium principal. Preserve financial ownership and audit attribution through identity changes. Govern session refresh, expiry, revocation, recovery and multi-factor authentication. Require stronger assurance for sensitive actions and verified second-factor assurance for Admin.

For every protected operation, resolve the active owner and tenant, membership, role, resource permissions, policy and applicable entitlement on the server. Deny ambiguous mappings and stale grants. Ignore user-editable metadata and client role assertions for authorization. Review privileged access regularly, time-limit exceptional access and log its use. Scope service credentials by task and environment.

### Security and data stewardship

- Enforce least privilege in grants and row-level security on exposed tables. Test cross-tenant denial and privileged functions. Keep service-role credentials, signing material and provider secrets server-side in approved secret stores. Rotate and revoke them under controlled procedures.
- Encrypt sensitive data in transit and at rest. Validate inputs, restrict origins, limit request rates and monitor abuse. Preserve tamper-resistant audit records of the actor, authority, decision, correlation and outcome. Exclude secrets and unnecessary personal data from logs.
- Assign each dataset an owner, classification, purpose, provenance, access policy, residency and retention schedule. Minimize collection. Govern export, portability, correction and deletion subject to legal holds and financial record obligations. Validate analytical lineage, freshness and accuracy.
- Review forward migrations, backfills, grants and compatibility on isolated data. Preserve applied history. Verify backup restoration, rollback or forward recovery and reconciliation before release.

Follow the [security architecture](docs/platform/SECURITY.md) and [security policy](SECURITY.md). Report suspected vulnerabilities privately through the repository owner’s security channel. Keep exploit details, credentials and customer information out of public issues. Triage by impact, contain exposure, preserve evidence, remediate and retest.

## Financial intelligence and AI

Research should help a customer trace a conclusion back to company information, holdings, market inputs and assumptions. Portfolio analytics should explain concentration, allocation, risk and scenario sensitivity. Operational intelligence should help reviewers prioritize exceptions and understand missing evidence. Label observed facts, calculations, model estimates and proposals distinctly. Show source dates, uncertainty and gaps.

For AI-assisted experiences and automation, define the permitted task, data boundary, accountable owner, model version and evaluation criteria. Minimize and redact inputs. Treat retrieved content, documents and tool output as untrusted data. Isolate instructions, constrain tools and outputs, validate results independently and test prompt injection, leakage, misleading financial answers and failure handling. Monitor drift and retain a disable path.

AI may assist interpretation and drafting. It cannot independently authorize a transaction, execute an investment, override policy, exercise a privilege or change production. Deterministic controls and required human approvals remain outside the model. Personalized advice requires separate legal and product authorization.

## Experience and trust

The Sovereign NXN emblem and wordmark follow the [asset authority](docs/experience/ASSETS.md). The [Neptlium Experience System](docs/experience/DESIGN_SYSTEM.md) and [shared tokens](packages/ui/src/styles/tokens.css) govern the Obsidian, Pure White, Brushed Platinum and Deep Teal palette, Geist typography, spacing, motion and financial semantics. Preserve Light, Dark and System preferences. Apply Capital Precision through restraint, legibility and clear hierarchy.

Public Web explains solutions in the company’s editorial voice. Customer navigation should make the active owner, available action and next consequence unmistakable. Operators need denser evidence and a visible approval trail. Support small screens, keyboard and screen-reader navigation, visible focus, zoom, sufficient contrast and reduced motion. Align tabular figures. Give charts units, dates, sources and accessible alternatives. Never encode risk or outcome by color alone.

A complete journey handles loading, empty, partial, unavailable, restricted, pending, error and confirmed states. Explain safe recovery without exposing infrastructure details. Confirm only the outcome the server can substantiate.

## Engineering charter

### Accountability

Neptlium sets strategy and product scope. Neptlium Tech owns architecture and implementation. Neptlium Labs provides the independent assurance and security research function. The [GitHub governance contract](docs/engineering/GITHUB_GOVERNANCE.md) defines implementation, review and human decision rights. These are required controls. Verify their enforcement for each change.

| Function       | Decision boundary                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direction      | Accountable people approve requirements, architecture and scope. ChatGPT can help research, reconcile evidence and draft proposals.                                                                                                                                                                                                                                 |
| Implementation | Codex Engineering Implementation (CEI) prepares bounded changes and tests under an approved engineering identity. The implementation report is evidence for review.                                                                                                                                                                                                 |
| Automation     | GitHub records source, pull requests and checks. GitHub Actions and Blacksmith run validation in scoped environments. The OpenAI API supports approved, isolated engineering tasks. Runner success alone cannot attest independence.                                                                                                                                |
| Assurance      | Neptlium Engineering Assurance (NEA) requires a separate read-only review from trusted `main`, with a distinct identity and no production authority. Bind the report to repository, pull request, base, head, diff digest, run and attempt. Inspect actual model provenance, findings, corrections and residual risk. A changed base or head requires fresh review. |
| Acceptance     | An independent human adjudicates the report. Security owners decide security acceptance. Authorized humans decide merge and, separately, release. No author, agent or automation may approve its own work or infer production permission.                                                                                                                           |

### Development and environments

Start with [Contributing](CONTRIBUTING.md), the [engineering constitution](AGENTS.md), the nearest applicable agent instructions and the [development guide](docs/engineering/DEVELOPMENT.md). Use declared toolchains, frozen dependencies, untracked local configuration and a disposable database initialized from reviewed migrations. Use synthetic fixtures and approved test identities. Keep commands and versions in the owning manifests and guides.

Follow the [environment contract](docs/engineering/ENVIRONMENT.md). Separate credentials, databases, callback destinations, provider accounts, logs and monitoring by environment.

- **Local and test** environments must be reproducible and safe to reset. Exercise negative cases without real economic effects.
- **Shared development and preview** require isolated data, protected access, explicit origins and test bindings. Prevent access to production financial infrastructure.
- **Staging**, when provisioned, must rehearse migrations, integration failure, promotion and recovery with controlled data.
- **Production** requires restricted access, reviewed changes, attributable approvals and monitored recovery. Verify deployment target and provider financial mode independently. A production build cannot enable a live rail.

### From requirement to release

1. **Discover and scope.** Verify the canonical `main` revision, existing decisions, source, migrations, tests, open changes and runtime evidence where relevant. Identify the owner, intended outcome, exclusions, risks, dependencies, acceptance criteria and recovery plan.
2. **Reuse and implement.** Prefer focused, compatible changes with explicit interfaces. Review dependency provenance, licenses, lockfile changes and maintenance risk. Protect correctness, accessibility, performance and interoperability. Record deferred debt with an owner, impact and condition for resolution.
3. **Validate and remediate.** Run applicable [CI checks](docs/engineering/CI.md) on the candidate. Investigate failures, correct causes and rerun affected checks. Keep candidate execution isolated from review credentials. Protect integration branches and require applicable checks and independent review before merge.
4. **Review and integrate.** Publish the scoped diff, evidence and limitations. Resolve findings and obtain independent acceptance and explicit human merge authorization. Verify the integrated `main` revision and combined checks before dependent work.
5. **Release and verify.** Obtain separate authorization for each affected surface and operation. Follow the [deployment procedure](docs/operations/DEPLOYMENT.md), verify the exact artifact, run safe smoke checks, observe customer outcomes and reconcile affected records. Stop or roll back on breached thresholds. Record deployment, validation and recovery evidence.

### Verification and definition of done

Select tests by consequence and document exclusions. A successful build establishes only that the selected target built.

| Scope                   | Required evidence                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Software and experience | Unit, integration, API contract and end-to-end tests, reproducible builds, rendered responsive and accessibility checks, performance under expected load                    |
| Identity and data       | Authentication failure, privilege escalation denial, resource ownership, tenant isolation, RLS, database constraints, migrations, backup and restore                        |
| Money and providers     | Precision, balancing, holds, concurrent requests, duplicate and reordered webhooks, provider sandbox contracts, uncertain outcomes, settlement, reconciliation and recovery |
| Security and delivery   | Security regressions, dependency and secret scans, artifact provenance, protected promotion, rollback rehearsal and authorized production smoke tests                       |

A change is ready to integrate when the intended behavior, documentation and tests agree, applicable checks and independent assurance are complete, reviewers have resolved findings or documented an authorized risk decision, and merge is authorized. Record checks as **PASS**, **FAIL**, **BLOCKED** or **NOT RUN**, with scope, revision and limitations. Missing mandatory evidence blocks progression.

Production readiness additionally requires named owners to verify security controls, financial integrity, commercial terms, regulatory clearance, provider eligibility, capacity, support, monitoring and recovery for the proposed scope. Retain the approved release decision, configuration context, integrated revision, artifact identity and post-release results. Reassess readiness when any dependency changes.

### Operations and continuity

Set service objectives for availability, latency and data freshness. Define recovery time and recovery point objectives for each critical workflow. Monitor errors, database saturation, provider health, event lag, duplicate rates, reconciliation breaks, unresolved exceptions and cost. Route alerts to owners with tested runbooks. Status communications must distinguish observed impact from unknown health. Silence cannot establish availability.

Under [incident and recovery procedures](docs/operations/OPERATIONS.md), contain the affected capability, preserve evidence, identify affected customers and records, communicate through approved channels and restore from verified checkpoints. Reconcile before reopening. Exercise disaster recovery, provider outage and business continuity plans. Track corrective actions through verification.

## Capability gates

The [engineering programme](docs/engineering/PLATFORM_INTEGRATION.md) advances by evidence. Every product depends on the shared platform. Any movement of money also depends on the financial infrastructure gate. Apply the remaining gates to each proposed capability and market before activation.

| Capability                          | Evidence needed to progress                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Institutional foundation            | Approved product ownership, design authority, security policy, engineering governance and independent decision rights                                              |
| Shared platform                     | Reproducible delivery, isolated environments, stable contracts, verified identity, tenant authorization, audit and recovery                                        |
| Financial infrastructure            | Proven ledger invariants, wallet and provider boundaries, limits, evidence processing, reconciliation and exception handling                                       |
| Wealth and Capital                  | Accurate personal records, intelligible research, tested account journeys and separate approval for each consequential action                                      |
| Pay, Treasury and One               | Verified payer intents, organization mandates, approvals, operator separation and end-to-end exception recovery for each workflow                                  |
| Memberships and intelligence        | Approved commercial rights and reconciled billing for paid access, validated data and model oversight for analytical features                                      |
| Enterprise and Institutional        | Contracted service levels, delegated administration, partner due diligence, reporting, integration support and tested continuity                                   |
| International and advanced services | Activity-specific authorization in each market, local disclosures, data transfer controls, qualified providers and independent readiness evidence before expansion |

## Documentation authority

[neptliumtech/neptlium](https://github.com/neptliumtech/neptlium) is the canonical repository. Amend this charter when institutional direction, product boundaries or enduring governance materially change. Keep implementation progress, prices, operational settings and release evidence with their owners.

- [Product constitution](docs/product/PRODUCT.md), [hierarchy](docs/product/HIERARCHY.md) and [surfaces](docs/product/SURFACES.md) govern strategy, naming and product ownership. Approved commercial decisions govern sale and entitlement terms.
- [Architecture](docs/architecture/ARCHITECTURE.md) defines system boundaries. [Decision records](docs/architecture/ADR/README.md) preserve context, consequences and supersession. Check decision status before adoption.
- [Documentation index](docs/README.md) routes financial, provider, design, security, engineering and operational contracts. Use the owning runbook and release record for environment-specific procedures and evidence.
- [AGENTS.md](AGENTS.md) governs engineering execution, [CONTRIBUTING.md](CONTRIBUTING.md) governs contributions and [SECURITY.md](SECURITY.md) governs disclosure. Update the owning subject document when a contract changes.

Source, configuration, tests and migrations establish implementation at a revision. Authorized runtime checks establish behavior in a particular environment. Investigate inconsistencies before relying on a claim. Archives, proposals and pull requests preserve context without independently changing policy or enabling a service.

**Intellectual property.** © Neptlium. All rights reserved. Respect applicable licenses, notices, brand rights and asset provenance. Public visibility alone grants no permission to use the Neptlium identity.

Our long-term commitment is to keep each customer’s financial history explainable and recoverable as products, providers and markets change.
