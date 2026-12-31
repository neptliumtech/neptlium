
<div align="center">

# NEPTLIUM

### Solutions-led Financial Technology

**Capital, intelligently managed.**

Financial intelligence · Capital infrastructure · Governed execution

[Neptlium](https://neptlium.com) · [Capital](https://app.neptlium.com) · [Engineering Assurance](https://github.com/Neptliumlabs)

<br />

**Every movement has authority. Every position has evidence.**

</div>

---

## Institutional Overview

Neptlium is a financial technology ecosystem designed to connect capital intelligence, financial infrastructure, portfolio visibility, treasury operations and controlled execution within a coherent operating environment.

The platform establishes a governed operating layer through which individuals, businesses and institutions can understand, organize and coordinate capital across financial systems.

Neptlium's architecture is founded on the separation of information, intelligence, authorization, infrastructure and execution.

Financial decisions must be informed.

Financial positions must be verifiable.

Financial operations must be authorized.

Financial records must be accountable.

---

## The Neptlium Operating Model

Neptlium organizes financial operations around a continuous lifecycle of observation, intelligence, decision-making, authorization, execution and reconciliation.

```mermaid
flowchart LR
    A["Observe"] --> B["Understand"]
    B --> C["Model"]
    C --> D["Review"]
    D --> E["Authorize"]
    E --> F["Execute"]
    F --> G["Reconcile"]
    G --> H["Monitor"]
    H --> A
```

The operating model establishes explicit boundaries between:

| Operating layer | Responsibility |
|---|---|
| **Observation** | Establish verified visibility into financial positions and activity |
| **Intelligence** | Interpret information, identify exposure and model potential outcomes |
| **Decision** | Establish explicit financial or operational intent |
| **Authorization** | Evaluate identity, eligibility, permissions and applicable policy |
| **Execution** | Coordinate approved operations through authorized infrastructure |
| **Reconciliation** | Validate external evidence against governed financial records |
| **Monitoring** | Maintain operational visibility, accountability and continuous oversight |

Intelligence does not independently acquire financial execution authority.

---

## Financial Solutions

Neptlium's product architecture encompasses complementary financial domains.

| Domain | Strategic responsibility |
|---|---|
| **Neptlium Wealth** | Portfolio intelligence, wealth visibility, financial positioning and allocation analysis |
| **Neptlium Capital** | Individual capital organization, financial positions and governed capital operations |
| **Neptlium Treasury** | Organizational liquidity, reserves, treasury positioning and controlled financial workflows |
| **Neptlium Pay** | Payment infrastructure, approved payment journeys and commercial financial coordination |
| **Neptlium Institutional** | Institutional financial requirements, advanced governance and organizational infrastructure |
| **Neptlium One** | Internal operational intelligence, administration, governance and infrastructure oversight |

These domains define the product architecture and strategic operating boundaries.

Their inclusion does not establish that every associated financial service, regulated activity or provider capability is currently available.

---

## Platform Surfaces

The Neptlium ecosystem separates public experiences, authenticated financial applications, internal operations and infrastructure services.

| Surface | Responsibility |
|---|---|
| **Web** | Institutional presence, product discovery and public information |
| **Capital — `apps/app`** | Authenticated individual capital operating environment |
| **Treasury** | Organizational financial and treasury operations |
| **Admin** | Restricted internal administration, governance and operational controls |
| **API — `apps/api`** | Identity-aware platform services and financial-domain authorities |
| **Pay** | Approved payment presentation and transaction journeys |
| **Docs** | Technical, developer and integration documentation |
| **Status** | Service availability and operational communications |

The authoritative surface inventory is maintained in [docs/product/SURFACES.md](docs/product/SURFACES.md).

A repository surface, route, interface or deployment does not independently certify that an associated financial capability is operationally enabled.

---

## System Architecture

Neptlium is organized around modular product surfaces, governed domain services, authoritative financial records and controlled infrastructure integrations.

```mermaid
flowchart TB
    subgraph Experience["Experience Layer"]
        WEB["Public Web"]
        CAPITAL["Capital"]
        TREASURY["Treasury"]
        PAY["Pay"]
        ADMIN["Internal Operations"]
    end

    subgraph Authority["Platform Authority"]
        ID["Identity & Principal Resolution"]
        AUTH["Authorization & Tenant Isolation"]
        POLICY["Policy & Capability Gates"]
        DOMAIN["Financial Domain Services"]
    end

    subgraph Intelligence["Intelligence Layer"]
        OBS["Observation"]
        MODEL["Modeling"]
        ANALYSIS["Financial Analysis"]
    end

    subgraph Financial["Financial Authority"]
        LEDGER["Canonical Ledger"]
        RECON["Reconciliation"]
        AUDIT["Audit & Evidence"]
        DATA[("Governed PostgreSQL")]
    end

    subgraph Infrastructure["Provider Infrastructure"]
        PAYMENTS["Payment Infrastructure"]
        CHAIN["Blockchain Infrastructure"]
        CUSTODY["Authorized Custody"]
        EXTERNAL["Approved External Services"]
    end

    WEB --> ID
    CAPITAL --> ID
    TREASURY --> ID
    PAY --> ID
    ADMIN --> ID

    ID --> AUTH
    AUTH --> POLICY
    POLICY --> DOMAIN

    DOMAIN --> LEDGER
    DOMAIN --> RECON
    DOMAIN --> AUDIT

    LEDGER --> DATA
    RECON --> DATA
    AUDIT --> DATA

    DOMAIN --> PAYMENTS
    DOMAIN --> CHAIN
    DOMAIN -. Capability gated .-> CUSTODY
    DOMAIN -. Capability gated .-> EXTERNAL

    PAYMENTS --> RECON
    CHAIN --> RECON
    CUSTODY --> RECON
    EXTERNAL --> RECON

    DATA --> OBS
    OBS --> MODEL
    MODEL --> ANALYSIS
    ANALYSIS -. Reviewed decision support .-> DOMAIN
```

This diagram describes the logical target architecture. The repository's implementation contracts, capability registry and environment-specific evidence determine actual availability.

---

## Sovereign Financial Authority

Neptlium maintains explicit ownership of its financial domain model, authorization policies and canonical financial records.

External providers supply infrastructure, operational capabilities and verifiable evidence.

They do not automatically acquire authority over Neptlium's financial state.

| Authority | Responsibility |
|---|---|
| **Identity authority** | Verified identity, sessions and stable principal resolution |
| **Authorization authority** | Roles, tenant membership, permissions and policy enforcement |
| **Financial authority** | Governed financial records and canonical ledger state |
| **Entitlement authority** | Server-owned membership and capability access |
| **Provider authority** | External infrastructure operations within approved boundaries |
| **Evidence authority** | Validated observations, confirmations and operational records |
| **Release authority** | Explicit authorization of production changes |

```mermaid
flowchart LR
    A["External Provider"] --> B["Authenticated Evidence"]
    B --> C["Durable Ingestion"]
    C --> D["Validation"]
    D --> E["Policy & Ownership"]
    E --> F["Reconciliation"]
    F --> G["Governed Posting"]
    G --> H["Canonical Financial State"]
    H --> I["Customer Projection"]
```

An external balance, payment confirmation, blockchain observation or provider event is not automatically available capital.

---

## Financial Infrastructure

Neptlium's infrastructure strategy prioritizes specialized provider capabilities operating under Neptlium-owned financial governance.

### Stripe

Stripe is a primary infrastructure direction for approved commercial payment operations and associated financial technology capabilities.

Potential integration domains include:

- Payment processing
- Commercial billing
- Subscription infrastructure
- Invoicing
- Connected-account infrastructure
- Payment risk controls
- Identity verification
- Financial reporting
- Approved embedded financial services

Availability is subject to account eligibility, provider agreements, jurisdiction, implementation maturity and applicable regulatory requirements.

Stripe payment processing must not be misrepresented as authorization to accept investment deposits, operate custody services or conduct regulated financial activities.

### Alchemy

Alchemy is a primary infrastructure direction for blockchain connectivity, transaction observation and digital-asset intelligence.

Potential integration domains include:

- Blockchain network connectivity
- Address activity monitoring
- Transaction verification
- Confirmation tracking
- Digital-asset observations
- Network and asset intelligence
- Blockchain event ingestion
- Evidence reconciliation

Blockchain observations do not independently establish ownership, settlement finality, custody authority or spendable balances.

### Privy — customer-controlled embedded wallets

Privy is the selected target provider for customer-controlled embedded wallet ownership and wallet evidence. It is separate from Neptlium authentication: Supabase Auth remains the sole login/session authority, and Neptlium retains principal, authorization, policy, ledger, and reconciliation authority.

Privy is **not implemented on the current main branch**. The existing #300, #302, and #304 pull requests are unmerged source candidates; they do not establish a mounted runtime integration, durable wallet binding, customer provisioning, signing, funding, settlement, or production capability. See the [Privy architecture and implementation status](docs/platform/PRIVY.md).

### Provider Governance

Every provider integration must define:

- Supported capabilities
- Environment boundaries
- Authentication requirements
- Credential ownership
- Authorization scope
- Data contracts
- Financial authority boundaries
- Event authenticity
- Failure handling
- Reconciliation requirements
- Operational dependencies
- Activation and suspension controls

See the [provider registry](docs/platform/PROVIDERS.md).

---

## Financial Event Processing

Financial infrastructure must process external events through authenticated, durable and deterministic workflows.

```mermaid
flowchart TB
    A["Provider Event"] --> B{"Authentic?"}

    B -->|No| X["Reject"]
    B -->|Yes| C{"Environment Valid?"}

    C -->|No| X
    C -->|Yes| D["Durable Event Inbox"]

    D --> E["Idempotency & Ownership"]
    E --> F["Governed Processing"]
    F --> G{"Authorized Disposition"}

    G -->|Evidence Only| H["Evidence Record"]
    G -->|Permitted Mutation| I["Transactional Domain Update"]
    G -->|Failure| J["Bounded Retry"]

    J --> F
    J --> K["Dead-Letter Review"]

    H --> L["Audit & Reconciliation"]
    I --> L
    K --> L
```

Required controls include:

- Signature verification
- Environment binding
- Durable ingestion
- Replay protection
- Idempotent processing
- Concurrency safety
- Transactional consistency
- Bounded retry behavior
- Dead-letter handling
- Evidence preservation
- Reconciliation
- Operational observability

Provider events must only produce financial or entitlement mutations when explicitly permitted by the relevant server-owned domain contract.

---

## Identity & Access Architecture

Supabase Auth owns authentication and session infrastructure.

Neptlium's platform services establish stable internal principals and apply server-owned authorization before granting access to protected resources or financial operations.

```mermaid
flowchart TB
    A["Authenticated Identity"] --> B["Verified Access Token"]
    B --> C["Stable Neptlium Principal"]
    C --> D["Tenant Membership"]
    D --> E["Role & Permissions"]
    E --> F["Policy Evaluation"]
    F --> G["Capability Authorization"]
    G --> H["Protected Domain Operation"]
```

Identity verification is not equivalent to financial authorization.

The identity architecture must preserve:

- Stable account ownership
- Tenant isolation
- Session integrity
- Server-side authorization
- Least-privilege access
- Account recoverability
- Administrative accountability
- Explicit privileged-operation controls

Supabase PostgreSQL provides governed persistence and row-level security.

See the [identity contract](docs/platform/IDENTITY.md).

---

## Membership & Entitlement Governance

Membership architecture separates commercial billing from platform authorization.

```mermaid
flowchart LR
    A["Membership Catalog"] --> B["Approved Commercial Journey"]
    B --> C["Verified Provider Evidence"]
    C --> D["Server-Owned Subscription Binding"]
    D --> E["Entitlement Authority"]
    E --> F["Capability Evaluation"]
    F --> G["Authorized Access"]
```

A payment provider may establish commercial subscription evidence.

Neptlium remains responsible for determining the resulting platform entitlements.

Membership controls must preserve:

- Server-owned entitlement definitions
- Explicit plan and capability mappings
- Verified subscription ownership
- Idempotent entitlement transitions
- Auditable membership changes
- Cancellation and expiry handling
- Separation of commercial access and regulated eligibility
- Environment-specific purchase activation

Membership purchase flows and associated financial capabilities remain subject to separate readiness and activation approval.

---

## Digital-Asset Infrastructure

Digital-asset operations must remain within explicitly authorized network, asset, custody and transaction boundaries.

The architectural direction for customer capital funding is crypto-native, subject to approved infrastructure and applicable requirements.

```mermaid
flowchart LR
    A["Supported Digital Asset"] --> B["Approved Network"]
    B --> C["Authorized Funding Route"]
    C --> D["Blockchain Observation"]
    D --> E["Confirmation & Validation"]
    E --> F["Reconciliation"]
    F --> G["Governed Financial Record"]
```

Required safeguards include:

- Supported network and asset validation
- Authorized address provisioning
- Transaction ownership verification
- Confirmation policies
- Duplicate-event protection
- Reconciliation
- Explicit withdrawal authorization
- Custody and signing isolation
- Operational recovery procedures

Fiat reporting denominations must not be misrepresented as supported customer funding methods.

Blockchain connectivity does not independently establish custody authorization.

No private keys, wallet signing material or privileged provider credentials may enter customer browsers.

---

## Financial Intelligence

Neptlium separates financial observation, analytical modeling and authorized execution.

Intelligence services may support:

- Portfolio visibility
- Capital positioning
- Allocation analysis
- Liquidity assessment
- Exposure analysis
- Concentration assessment
- Scenario modeling
- Operational intelligence
- Financial reporting
- Infrastructure monitoring

```mermaid
flowchart LR
    A["Verified Financial Data"] --> B["Observation"]
    B --> C["Analysis"]
    C --> D["Scenario Modeling"]
    D --> E["Decision Support"]
    E --> F["Authorized Review"]
    F -. Separate execution authority .-> G["Controlled Operation"]
```

Intelligence must not fabricate financial records, guarantee modeled outcomes or independently execute consequential financial decisions.

Artificial intelligence and automated agents remain subject to explicit permissions, bounded capabilities, evaluation requirements and human authorization where required.

---

## Repository Architecture

Neptlium is maintained as a pnpm and Turborepo monorepo.

The repository establishes a canonical engineering environment for independently deployable applications, shared domain packages, database infrastructure, documentation and operational tooling.

```text
neptlium/
│
├── apps/
│   └── Deployable applications and API services
│
├── packages/
│   └── Shared domain, UI and infrastructure libraries
│
├── supabase/
│   └── Database schema, migrations and verification
│
├── docs/
│   └── Product, architecture and engineering contracts
│
├── scripts/
│   └── Engineering and operational automation
│
├── AGENTS.md
│   └── Coding-agent operating contract
│
├── SECURITY.md
│   └── Security policy
│
└── README.md
    └── Canonical repository orientation
```

This is a logical repository map rather than an exhaustive filesystem inventory.

The canonical integration branch is `main`.

The canonical product engineering repository is:

[neptliumtech/neptlium](https://github.com/neptliumtech/neptlium)

---

## Technology Foundation

| Layer | Technology |
|---|---|
| Application framework | Next.js |
| Interface architecture | React |
| Application language | TypeScript |
| Monorepo orchestration | Turborepo |
| Package management | pnpm |
| Identity infrastructure | Supabase Auth |
| Selected embedded-wallet target | Privy (not yet implemented on main) |
| Database infrastructure | PostgreSQL |
| Data access controls | Row-Level Security |
| Application deployment | Vercel |
| Source control | GitHub |
| Engineering automation | GitHub Actions and approved CI infrastructure |
| Provider integrations | Modular, capability-governed adapters |
| Experience architecture | Shared design and interface systems |

Technology selection must serve architectural correctness, security, operational reliability and product requirements.

The repository manifests, lockfiles and deployment configuration define the authoritative implementation and version requirements.

---

## Experience Architecture

Neptlium's experience architecture establishes consistency across public, authenticated, financial and administrative surfaces.

The design system must support:

- Institutional visual identity
- Consistent typography
- Shared interface primitives
- Accessible interactions
- Responsive layouts
- Mobile-first financial experiences
- Accurate financial representations
- Explicit operational states
- Consistent navigation
- Clear permission and capability boundaries

Every consequential interface must appropriately represent:

| State | Requirement |
|---|---|
| Loading | Communicate ongoing retrieval or processing |
| Empty | Distinguish absence of records from failure |
| Unavailable | Explain unavailable infrastructure or capabilities |
| Restricted | Communicate authorization or eligibility boundaries |
| Pending | Represent operations awaiting completion |
| Error | Provide accurate failure information and safe recovery |
| Success | Confirm only verified successful outcomes |
| Populated | Present authoritative and correctly formatted data |

See the [design system](docs/experience/DESIGN_SYSTEM.md) and [brand assets](docs/experience/ASSETS.md).

---

## Neptlium Engineering Principles

### 01 — Canonical Authority

Neptlium retains ownership of its financial domain model, policy decisions, entitlement authority and governed financial records.

### 02 — Truthful Representation

Financial interfaces must never fabricate balances, transactions, performance, investment positions, funding addresses or operational availability.

### 03 — Explicit Authorization

Every consequential operation must establish identity, ownership, permissions, policy and capability authorization.

### 04 — Fail-Closed Governance

Missing authorization, invalid configuration, unavailable evidence or unresolved eligibility must prevent restricted operations.

### 05 — Provider Isolation

External infrastructure operates through explicit contracts and controlled capabilities.

### 06 — Deterministic Financial Processing

Financial mutations must be idempotent, transactional, auditable and reconcilable.

### 07 — Intelligence Separation

Intelligence may inform decisions but cannot independently acquire financial authority.

### 08 — Security by Design

Secrets, signing material and privileged credentials remain within authorized server-side environments.

### 09 — Operational Recoverability

Consequential infrastructure changes require recovery planning, verification and appropriate rollback or remediation procedures.

### 10 — Independent Assurance

Implementation claims must be independently verifiable before consequential production release.

---

## Engineering Governance

Neptlium separates engineering implementation, independent assurance and production authorization.

```mermaid
flowchart TB
    N["NEPTLIUM<br/>Institutional Governance"]

    N --> T["NEPTLIUM TECH<br/>Engineering Implementation"]
    N --> L["NEPTLIUM LABS<br/>Independent Assurance"]

    T --> A["Architecture & Development"]
    A --> B["Build & Verification"]
    B --> L

    L --> C{"Technical Acceptance"}

    C -->|PASS| D["Release Authorization"]
    C -->|FAIL| E["Corrective Engineering"]
    C -->|BLOCKED| F["Resolve Dependencies"]

    E --> T
    F --> L

    D --> G["Controlled Deployment"]
    G --> H["Operational Verification"]
    H --> L
```

| Function | Responsibility |
|---|---|
| **Neptlium** | Institutional direction and operational governance |
| **Neptlium Tech** | Canonical architecture, engineering implementation and product development |
| **Neptlium Labs** | Independent engineering assurance, security research and technical acceptance |
| **Authorized Release Authority** | Explicit production authorization and operational accountability |

The Neptlium Engineering Assurance framework establishes the target operating standard for independent review.

See [Neptlium Labs](https://github.com/Neptliumlabs).

---

## Engineering Lifecycle

All consequential engineering changes must follow an identifiable and governed lifecycle.

```mermaid
flowchart LR
    A["Requirements"] --> B["Architecture"]
    B --> C["Implementation"]
    C --> D["Automated Verification"]
    D --> E["Independent Assurance"]
    E --> F["Release Authorization"]
    F --> G["Deployment"]
    G --> H["Operational Verification"]
    H --> I["Continuous Improvement"]
```

Engineering work must establish:

- Approved requirements
- Canonical architectural references
- Explicit implementation scope
- Relevant security requirements
- Identifiable source revisions
- Reproducible verification
- Documented findings
- Acceptance criteria
- Operational dependencies
- Release authorization requirements

Unresolved implementation claims must not be represented as verified operational capabilities.

---

## Independent Technical Acceptance

Consequential changes require independent evaluation against the approved engineering scope.

| Verdict | Definition |
|---|---|
| **PASS** | Mandatory technical acceptance requirements are independently verified |
| **FAIL** | Evidence establishes an unmet mandatory requirement |
| **BLOCKED** | Missing evidence, access or dependencies prevent a defensible verdict |

Formal acceptance evidence should identify:

- Repository and pull request
- Base and exact reviewed head commit
- Scope and implementation boundaries
- Build and test results
- Security findings
- Migration verification
- Environment-specific evidence
- Unresolved risks
- Reviewer identity
- Acceptance verdict
- Remaining authorization requirements

Technical acceptance is not production authorization.

A successful CI workflow is not, by itself, independent technical acceptance.

Material changes to a reviewed revision require renewed verification of affected acceptance requirements.

---

## Environment & Deployment Governance

Neptlium applications may deploy independently while remaining subject to shared architectural and operational contracts.

```mermaid
flowchart LR
    A["Local Engineering"] --> B["Isolated Verification"]
    B --> C["Development Environment"]
    C --> D["Independent Acceptance"]
    D --> E["Authorized Release"]
    E --> F["Production"]
    F --> G["Post-Release Verification"]
```

Environment boundaries must preserve:

- Credential isolation
- Database isolation
- Provider environment binding
- Deployment provenance
- Configuration consistency
- Financial data protection
- Operational recoverability
- Explicit capability activation

Production database migrations, privileged infrastructure changes and financial capability activation require explicit authorization and appropriate recovery evidence.

A successful deployment does not independently establish financial service readiness.

See [Deployment operations](docs/operations/DEPLOYMENT.md).

---

## Operational Reliability

Neptlium's operational architecture must support continuous visibility into platform health and consequential financial workflows.

Operational assurance encompasses:

- Application availability
- API health
- Database integrity
- Provider connectivity
- Webhook delivery
- Event processing
- Reconciliation
- Authentication health
- Infrastructure configuration
- Deployment verification
- Incident response
- Recovery procedures

Operational controls must distinguish between:

- Healthy
- Degraded
- Unavailable
- Restricted
- Pending verification
- Recovery in progress

Operational incidents must be investigated through verifiable evidence rather than assumptions derived from interface availability.

---

## Security Architecture

Neptlium applies defense-in-depth principles across application, infrastructure and financial-domain boundaries.

Security requirements include:

- Verified authentication
- Server-owned authorization
- Tenant-scoped access
- Row-level database security
- Least-privilege permissions
- Protected administrative operations
- Secure session handling
- Authenticated provider communication
- Secret management
- Dependency security
- Auditable privileged actions
- Environment isolation
- Responsible vulnerability disclosure

Never commit:

- Production credentials
- Supabase service-role keys
- Provider secret keys
- Webhook signing secrets
- Wallet private keys
- Signing material
- Production session tokens
- Customer financial information

Report vulnerabilities through the process defined in [SECURITY.md](SECURITY.md).

---

## Developer Onboarding

Start with:

1. [Developer onboarding](docs/engineering/DEVELOPMENT.md)
2. [Documentation index](docs/README.md)
3. [Platform surface inventory](docs/product/SURFACES.md)
4. [Identity architecture](docs/platform/IDENTITY.md)
5. [Provider registry](docs/platform/PROVIDERS.md)
6. [Agent operating contract](AGENTS.md)

Use the Node.js version configured for the relevant CI job and the repository-pinned pnpm version.

Install dependencies from the monorepo root:

```bash
pnpm install --frozen-lockfile
```

Start the applicable development environment:

```bash
pnpm dev
```

Before submitting changes, execute the applicable verification commands:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Additional domain-specific checks, database verification, security tests and deployment contracts may be required.

These commands describe the expected engineering workflow. They do not constitute a claim that every repository check currently passes.

---

## Coding-Agent Governance

Automated engineering agents operate within the same architectural, security and authorization boundaries as human contributors.

All agents must begin with the canonical repository context and applicable engineering contracts.

Agents must:

- Inspect existing implementation before proposing replacements
- Preserve established architectural decisions
- Identify canonical sources of truth
- Respect approved implementation scope
- Avoid unauthorized infrastructure changes
- Preserve existing working capabilities
- Produce reproducible verification evidence
- Disclose incomplete work and unresolved blockers
- Avoid unsupported operational claims
- Maintain documentation consistency
- Respect independent acceptance requirements

Agents must not silently expand financial authority, activate restricted capabilities, expose credentials or authorize their own consequential production changes.

See [AGENTS.md](AGENTS.md).

---

## Documentation Authority

Repository documentation defines the operating contracts through which product, engineering, infrastructure and security decisions are coordinated.

| Reference | Responsibility |
|---|---|
| [Documentation index](docs/README.md) | Canonical documentation navigation |
| [Developer onboarding](docs/engineering/DEVELOPMENT.md) | Engineering environment and contributor workflow |
| [Surface inventory](docs/product/SURFACES.md) | Product and deployment boundaries |
| [Identity contract](docs/platform/IDENTITY.md) | Authentication and principal architecture |
| [Provider registry](docs/platform/PROVIDERS.md) | External infrastructure contracts |
| [Deployment operations](docs/operations/DEPLOYMENT.md) | Deployment and operational governance |
| [Design system](docs/experience/DESIGN_SYSTEM.md) | Shared experience architecture |
| [Brand assets](docs/experience/ASSETS.md) | Institutional visual assets |
| [Agent contract](AGENTS.md) | Automated engineering governance |
| [Security policy](SECURITY.md) | Security and responsible disclosure |

Detailed implementation contracts take precedence over high-level architectural descriptions.

Contradictions between documentation, source code and operational configuration must be explicitly investigated and resolved.

---

## Platform Boundaries

Neptlium is not designed as:

- A speculative cryptocurrency exchange
- A high-frequency trading terminal
- An unrestricted consumer banking system
- An autonomous capital execution bot
- A guaranteed-return investment platform
- An ungoverned financial aggregation service

Neptlium's operating architecture establishes controlled relationships between capital information, financial intelligence, infrastructure capabilities and authorized execution.

Financial service availability must remain subject to jurisdiction, eligibility, provider support, operational readiness and applicable legal and regulatory requirements.

---

## Institutional Engineering References

Neptlium's engineering standards draw upon established software, security and infrastructure practices.

| Reference | Area of application |
|---|---|
| [Google Engineering Practices](https://google.github.io/eng-practices/) | Engineering quality and code review |
| [Google SRE](https://sre.google/) | Reliability and operational excellence |
| [NIST SSDF](https://csrc.nist.gov/projects/ssdf) | Secure development governance |
| [OWASP](https://owasp.org/) | Application security |
| [OpenSSF](https://openssf.org/) | Software supply-chain security |
| [SLSA](https://slsa.dev/) | Build provenance and integrity |
| [OpenTelemetry](https://opentelemetry.io/) | Observability |
| [Stripe Documentation](https://docs.stripe.com/) | Payment infrastructure contracts |
| [Alchemy Documentation](https://www.alchemy.com/docs) | Blockchain infrastructure contracts |
| [Supabase Documentation](https://supabase.com/docs) | Identity and database infrastructure |
| [Vercel Documentation](https://vercel.com/docs) | Application deployment infrastructure |

These references inform engineering requirements and architectural decisions.

Their inclusion does not imply affiliation, endorsement, certification or regulatory authorization.

---

## Institutional Resources

| Resource | Responsibility |
|---|---|
| [neptlium.com](https://neptlium.com) | Institutional presence and financial solutions |
| [app.neptlium.com](https://app.neptlium.com) | Authenticated capital environment |
| [Neptlium Tech](https://github.com/neptliumtech) | Product and infrastructure engineering |
| [Canonical Repository](https://github.com/neptliumtech/neptlium) | Authoritative product implementation |
| [Neptlium Labs](https://github.com/Neptliumlabs) | Independent engineering assurance and research |

---

## Institutional Commitment

Neptlium is founded on the principle that financial technology must combine intelligent information with accountable infrastructure.

Capital visibility requires evidence.

Financial intelligence requires integrity.

Execution requires authority.

Infrastructure requires continuous assurance.

Our objective is to establish a coherent financial operating environment through which capital can be understood, organized and coordinated with greater discipline.

---

<div align="center">

# NEPTLIUM

### Capital, intelligently managed.

**Intelligence. Infrastructure. Integrity.**

<br />

[Neptlium](https://neptlium.com) · [Capital](https://app.neptlium.com) · [Engineering](https://github.com/neptliumtech) · [Assurance](https://github.com/Neptliumlabs)

<br /><br />

<sub>
This repository documents Neptlium's product architecture, engineering standards and institutional operating model. Individual financial capabilities remain subject to implementation, independent verification, operational authorization, provider eligibility and applicable regulation.
</sub>

<br /><br />

<sub>
Nothing in this repository constitutes investment, legal, tax or financial advice, a guarantee of financial performance, or a representation of regulatory authorization.
</sub>

<br /><br />

© 2026 Neptlium. All rights reserved.

</div>
