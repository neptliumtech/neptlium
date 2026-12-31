# NPT-PRIVY-MCP-006 · Independent review requested

31 December 2026 · Candidate 0.4.0-rc6 · No release or write authorization
Base Site commit b9a3666bb743c7eed55fe838302ffba8cb19e17d, deployed version 0.3.0.

## Proposed decision
Review one creation of an unattached Ethereum policy named NPT production assurance 006 in the existing Neptlium production app. It denies eth_sendTransaction to the zero address. It is a persistent test object. Never attach it to a wallet. No signing, transfer, wallet change, deletion or automatic retry is requested. Read policy.json for the exact proposed body. The candidate payload matches the file digest in local tests. No deployment-bound equivalence has been verified.

## Evidence
- Live wallet-list HTTP 200 with body discarded. This does not establish policy creation or policy read permissions.
- The dashboard screenshot showed no policies. The private write journal had zero rows when checked. Neither establishes current provider inventory.
- The deployed connector requires an existing policy ID before creating a policy. The candidate adds an explicit first-policy mode with a distinct signed operation. Existing approvals cannot authorize that operation.
- Run node --test assurance.test.js with Node 24 in this directory. Tests use in-memory SQLite, generated test-only keys and simulated provider responses. No provider was contacted by the tests.

## Independent checks before release
1. Confirm the production app and current empty policy inventory directly in Privy. Do not use first-policy mode if the list changed. Confirm policy semantics, current endpoint permissions and independent authorization. Wallet-list success cannot prove GET access to the newly created policy.
2. Review the Worker and API command against the Site base. Verify the application fingerprint and exact policy digest from independent sources. Review team membership and immutable operator identity in the Neptlium API and Supabase. These controls remain prerequisites outside this candidate. Distinct strings alone cannot establish independent reviewers. Never use the test signing keys.
3. Confirm credential rotation after the initial ordinary-variable storage. Verify that read and write credentials are distinct and appropriately scoped. Independently control the review key and audit records. Verify rollback compatibility and preserve the journal across releases.
4. No live deployment, activation or signing is requested by this file. Require explicit production authorization before executing the proposed operation. The independent signed operation would be privy.policy.create.first.unattached with a lifetime of at most 900 seconds. The exact serialization is in api/commands.js. Approval must be tied to the reviewed release through the release process.
5. If later authorized, require a durable claim before POST and compare the returned object with a separate GET. On any uncertain result preserve the original claim and reconcile in Privy. Never clear it to retry. Remove write access after verification. Cleanup needs separate approval.

Reference documentation
- https://docs.privy.io/api-reference/policies/create
- https://docs.privy.io/api-reference/policies/get

## Repository review scope

This folder is an unmounted review copy of the standalone connector. This revision supersedes the original private review package. The earlier package contains RC1. Both SQLite scripts are isolated test fixtures only. Do not apply it to a hosted database. No Neptlium deployment configuration references this copy. From this folder run `node --test assurance.test.js`. The package manifest here contains no deployment command.

Compare the Worker and test source with Site commit b9a3666bb743c7eed55fe838302ffba8cb19e17d when reviewing the change. After approval, recheck the reviewed source digest before any separately authorized publication. The connector alone does not establish the Neptlium API principal or independent operator approval. No release or provider action follows from accepting this review copy.


## RC2 review boundary

This is a contract prototype. No production implementation of NEPTLIUM_API, session exchange or inventory reservation is included. The Worker denies tool calls without the service binding and delegated authorization. Deploying this copy would interrupt the running connector. Do not deploy it.

- The reviewed ingress must supply a separate delegated Neptlium session proof. Never forward a ChatGPT bearer token as a Supabase credential. The authenticated service must validate Supabase Auth, immutable actor, active tenant membership, per-tool permissions, app binding and the actual executing release from trusted deployment provenance. It must issue a short-lived authorization handle. Header user IDs have no authority.
- The service must independently authorize the reviewer and atomically consume the approval while holding exclusive creation authority across every application and dashboard writer. Confirm fresh, app-scoped empty inventory in first-policy mode and permission for policy read-back. A manual flag and a wallet read are insufficient. If an authoritative check or exclusion guarantee is unavailable, refuse the operation. The test double exercises responses only. No real locking claim is made.
- Bind the signature to the exact operation, app fingerprint, tenant, release digest, bound policy or null, subject, reviewer, request, policy digest and time window. Preserve the reservation until independent reconciliation, including when a journal write fails. The fixture database is supplementary evidence. It does not replace an immutable governed audit trail.
- Accept only the documented v1 subset with null owner, positive creation timestamp, fixed rule and condition fields and matching policy and rule identifiers. Reject extra fields until reviewed. Verification concerns the policy body only. No wallet attachment is requested or certified. The read tool operates solely on a configured policy ID. Without a binding, including immediately after first creation, it returns no_bound_policy.
- Reference [Privy policy response](https://docs.privy.io/api-reference/policies/get). Local fixtures do not establish real provider compatibility. Confirm hosted transport and endpoint behavior separately.

## RC3 review changes

Receipt records now use both tenant and subject. The original single-subject receipt table is left untouched and unused. No historical receipt is attributed to a tenant by inference. App-wide uniqueness remains enforced, while previous claim details are scoped to tenant and subject. Requests declaring unsupported protocol versions fail before authorization. Tests independently hash policy.json, sign that digest and compare the exact request bytes. Review 170 remains blocking for RC2. RC3 still needs a real authorization service, integration evidence and separate approval.


## RC4 · supersedes the RC2 service interface

Review 171 blocked RC3. The Worker now relays only the delegated proof and allowed tool name to NEPTLIUM_API.execute. Do not give it Privy keys or direct journal access. The unmounted API command owns the provider calls, signed approval verification, scoped reads, durable claim and read-back. It depends on a trusted AUTHORITY implemented inside Neptlium. Only the test harness supplies that dependency. No hosted service, principal exchange or production deployment is included.

AUTHORITY.authorize must enforce all RC2 requirements and resolve policyId and policyTenant for the active tenant from server-owned mappings. reservePolicyCreation must independently reconstruct the signed message including issue time and verify the signature against the governed reviewer registry, compare all claims, consume the grant once, and obtain a durable app-wide hold across all writers. confirmSubmission revalidates the exact hold and command before submission. A hold must survive uncertain outcomes and stay exclusive until separately reconciled. A successful fixture response cannot establish these properties in production. Review neither authorizes publication nor removes the need for independent audit and inventory evidence.

## RC5 · reconciliation

Review 172 blocked RC4. If a successful create returns a valid identifier with an unexpected body, the identifier is retained only as an unverified reconciliation reference. No automatic retries are allowed. After reservation, a rejected or failed claim requires manual reconciliation with the governed service even if no local row exists. The authority must retain the hold and its audit record. Wired protocol tests include a valid dispatch and a missing proof case. Production controls and integration evidence remain outstanding.

## RC6 · reservation ambiguity and reference persistence

Only an explicit no-commit rejection from the trusted authority matching the request and app can confirm no hold. All ambiguous responses require manual reconciliation. A valid create ID is checkpointed before read-back. If both checkpointing and finalization fail, freeze the operation, preserve the original claim, and reconcile the authority request, app and submission time with independent Privy records. Never infer absence or resubmit. Configured policy reads report envelope checks only. The self-test declares replacement of the prior receipt.
