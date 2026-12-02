# Neptlium ONE — Temporal worker foundation

This is a separately deployable, persistent Python worker. It is deliberately outside Vercel serverless execution.

## Current scope

- Connects to a local Temporal development server.
- Registers a durable, long-running approval workflow.
- Waits for an approval signal and expires after a bounded timeout.
- Binds a decision to the exact SHA-256 digest of the proposed action.
- Rejects stale decisions, duplicate resolutions and requester self-approval.
- Does not connect to Supabase, Stripe, GitHub, Vercel or production credentials.
- Does not authenticate or authorize the reviewer. A future Neptlium API integration must verify the human's identity, role, approval policy and step-up requirements before signaling this workflow.

Temporal history is workflow execution evidence, not Neptlium's authoritative audit ledger.

## Requirements

- Python 3.11+
- uv
- Temporal CLI

## Local development

From this directory:

```sh
uv sync
export PYTHONPATH=src
temporal server start-dev --ui-port 8233
```

In a second terminal:

```sh
PYTHONPATH=src uv run python -m neptlium_orchestrator.worker
```

In a third terminal, start a sample approval workflow. Use a 64-character lowercase SHA-256 digest:

```sh
PYTHONPATH=src uv run python -m neptlium_orchestrator.start_approval \
  --approval-id local-demo-001 \
  --requested-by principal-requester \
  --action-type documentation.change \
  --target neptlium-one-local \
  --action-sha256 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
```

Open the Temporal UI at http://localhost:8233.

The local workflow remains waiting until a trusted signaler resolves it or the timeout expires. No approval-signal CLI is provided intentionally: production decisions must be authenticated and authorized through the Neptlium API, not by direct Temporal access.

## Configuration

Copy `.env.example` into your local environment as needed. The local defaults connect to `localhost:7233`, namespace `default`, task queue `neptlium-one-local`.

No LLM key is required for this approval workflow. Do not add provider secrets to source control.

## Validation

```sh
PYTHONPATH=src uv run python -m unittest discover -s tests -v
```

## Production boundary

This worker is not production-enabled. Before production use, the system still needs a reviewed API-to-Temporal service authentication contract, durable approval records in Neptlium's database, outbox/idempotency handling, independent security review, deployment/secret configuration, and authorized worker hosting. Temporal Cloud is not configured or enabled by this change.
