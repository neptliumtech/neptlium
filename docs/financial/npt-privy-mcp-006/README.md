# NPT-PRIVY-MCP-006 · Independent review requested

31 December 2026 · Candidate 0.4.0-rc1 · No release or write authorization
Base Site commit b9a3666bb743c7eed55fe838302ffba8cb19e17d, deployed version 0.3.0.

## Proposed decision
Review one creation of an unattached Ethereum policy named NPT production assurance 006 in the existing Neptlium production app. It denies eth_sendTransaction to the zero address. It is a persistent test object. Never attach it to a wallet. No signing, transfer, wallet change, deletion or automatic retry is requested. Read policy.json for the exact proposed body. Its SHA-256 matches the deployed connector's policy digest.

## Evidence
- Live wallet-list HTTP 200 with body discarded. This does not establish policy creation or policy read permissions.
- The dashboard screenshot showed no policies. The private write journal had zero rows when checked. Neither establishes current provider inventory.
- The deployed connector requires an existing policy ID before creating a policy. The candidate adds an explicit first-policy mode with a distinct signed operation. Existing approvals cannot authorize that operation.
- Run node --test assurance.test.js with Node 24 in this directory. Tests use in-memory SQLite, generated test-only keys and simulated provider responses. No provider was contacted by the tests.

## Independent checks before release
1. Confirm the production app and current empty policy inventory directly in Privy. Do not use first-policy mode if the list changed. Confirm policy semantics, current endpoint permissions and independent authorization. Wallet-list success cannot prove GET access to the newly created policy.
2. Review the Worker against the Site base. Verify the application fingerprint and exact policy digest from independent sources. Review team membership and immutable operator identity in the Neptlium API and Supabase. These controls remain prerequisites outside this candidate. Distinct strings alone cannot establish independent reviewers. Never use the test signing keys.
3. Confirm credential rotation after the initial ordinary-variable storage. Verify that read and write credentials are distinct and appropriately scoped. Independently control the review key and audit records. Verify rollback compatibility and preserve the journal across releases.
4. No live deployment, activation or signing is requested by this file. Require explicit production authorization before executing the proposed operation. The independent signed operation would be privy.policy.create.first.unattached with a lifetime of at most 900 seconds. The exact serialization is in worker/index.js. Approval must be tied to the reviewed release through the release process.
5. If later authorized, require a durable claim before POST and compare the returned object with a separate GET. On any uncertain result preserve the original claim and reconcile in Privy. Never clear it to retry. Remove write access after verification. Cleanup needs separate approval.

Reference documentation
- https://docs.privy.io/api-reference/policies/create
- https://docs.privy.io/api-reference/policies/get

## Repository review scope

This folder is an unmounted review copy of the standalone connector. The Worker, tests and SQL match the source in the private review package. The SQLite schema is for local test setup only. Do not apply it to a hosted database. No Neptlium deployment configuration references this copy. From this folder run `node --test assurance.test.js`. The package manifest here contains no deployment command.

Compare the Worker and test source with Site commit b9a3666bb743c7eed55fe838302ffba8cb19e17d when reviewing the change. After approval, recheck the reviewed source digest before any separately authorized publication. The connector alone does not establish the Neptlium API principal or independent operator approval. No release or provider action follows from accepting this review copy.
