# Artemis — explicit NEA review queue

**Transition proposal.** Artemis is the assurance plane; NEA is its existing
independent technical-review engine. Neither is a GitHub human reviewer.
Artemy remains a separate metadata/evidence advisory. See
[Artemy PR acceptance](../ARTEMY_PR_ACCEPTANCE.md) and
[governance activation](../ARTEMY_GOVERNANCE_ACTIVATION.md).

This candidate adds a read-only review scheduling advisory. It does not
replace NEA, change its inputs or invoke the engineering runner.

## Operation after independent review and authorized merge

The new workflow `Artemis NEA review queue` runs when a named CI or Codex Engineering Runner workflow completes, or
manually from trusted main. It has no periodic schedule. Successful, failed and
cancelled runs are wake-ups only: the queue does not infer an acceptance verdict
from the triggering run. Same-repository completions are coalesced by the
advisory concurrency group; each admitted execution re-reads current state,
rather than treating the event payload as an exact-head result. The advisory
checks out only the trusted default-branch workflow revision (never the
triggering PR head), downloads no upstream artifacts or caches, and calls
read-only GitHub APIs. The compare endpoint can also return commit messages
and file patches: the shared API client bounds each response, the queue
uses only ancestry fields, and neither commit messages nor patches are logged.
It evaluates up to the latest 20 open main-targeting PRs,
not an exhaustive backlog. A changed source revision invalidates the
proposal. Forks, drafts, closed or merged PRs, non-descendants, ambiguous
or malformed evidence and changes outside NEA's current file limit are
held. See the job summary for exact proposed input fields.

- HOLD: no dispatch proposal. Inspect blocking condition; existing
  status presence (case-insensitive context) is only an indication to inspect
  the underlying review evidence, not proof that it is genuine or passed.
- OPERATOR_CHECK_REQUIRED: no NEA status was observed for that head.
  Before using the proposed inputs, inspect the actual
  [Codex Engineering Runner](https://github.com/neptliumtech/neptlium/actions/workflows/codex-engineering.yml)
  for a previously requested, running, pending, or failed review,
  verify current head/base, and check the full NEA diff/context limits.
  Dispatch `independent-review` from main only when authorized. Do not
  retry merely to obtain a favorable verdict.

The collector cannot know the full runner history from commit statuses;
absence of a status never establishes that a new review is warranted.
Technical-review output, existing NEA status provenance/verification,
exact source acceptance, and independent human adjudication remain the
responsibility of the existing trusted workflow and its authorized
review and release owners. No approval, certification, merge,
deployment, migration, wallet mutation, ledger credit or payment is
authorized by this queue.

The queue deliberately has no actions:write, statuses:write, external
API credentials, candidate execution in the advisory job, or review
dispatch capability. The PR-only contract job runs synthetic tests
without workflow/environment secrets or write permissions. It is
path-filtered and must not become a required always-on branch check.

The completion trigger cannot run until this reviewed workflow is present on
the default branch. Pull-request contract tests do not activate the advisory.
This change does not guarantee automatic execution of successor stages: the
existing advisory has no dispatch authority. A trusted dispatcher must be a
separately reviewed transition. Do not use the completion trigger to
automatically merge or promote a deployment.

## Future activation gate

Automated dispatch needs a separately reviewed, least-privilege
dispatcher with durable exact-PR/base/head request deduplication,
bounded cost and retry policy, current source revalidation, and a
verified runner identity/receipt. Do not turn the advisory into an
automatic dispatcher solely by granting permissions. Production and
financial controls remain unchanged. No additional credentials are
required for this advisory.
