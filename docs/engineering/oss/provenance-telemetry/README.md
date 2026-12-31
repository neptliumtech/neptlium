# NEP-OSS-004 — Synthetic artifact provenance and observability

**Status:** research prototype; exact candidate evidence and human approval required. Baseline: `neptliumtech/neptlium:main` at `02d35f41e437ede4855d4f27ed10f21bae5e4d39`.

This proposal deliberately introduces **no** production instrumentation, telemetry sink, observability subscription, Supabase/Stripe/Alchemy integration, API route, or privileged runtime configuration.

## Cosign integrity laboratory

`scripts/oss/provenance/synthetic_cosign.py` downloads official Cosign v3.1.6 Linux AMD64 release bytes, validates SHA-256 `318a99ade4156a0c4113aa983b46c0a0830fa7896a096c63121ee47b610a94c6`, creates a disposable keypair, signs a synthetic JSON blob, verifies it, then proves a modified blob fails verification.

**Limit:** an ephemeral key demonstrates signing correctness, **not identity attestation**. No trusted GitHub OIDC issuer, Rekor evidence, independent signature verification identity or production signing credential is established. Do not promote to Artemis evidence signing without NEP-ART-003 authority design.

## Observability laboratory

`scripts/oss/telemetry/otlp-protocol.test.mjs` runs a bound-to-127.0.0.1 ephemeral HTTP collector fixture and sends synthetic OTLP/HTTP JSON-shaped trace data. A fixed set of service names and operation names, key allowlist, value limits, strict trace identifiers and maximum payload sizes prevent unauthorized attributes or high-cardinality labels from being accepted. Negative tests send sensitive attribute names and malformed traces and require HTTP 400.

**Limit:** this is a **protocol-shape contract fixture**, not the upstream OpenTelemetry Collector executable or SDK interoperability test. Real exporter compatibility, complete OTLP schema, cross-language traces, API activity, metrics/logs, sampling, retention, off-host endpoints and performance have not been validated. Do not disclose customer IDs, email, credentials, wallet addresses or balances via tracing.

## Isolation and dependencies

New GitHub Actions workflow uses a GitHub-hosted ephemeral runner with `contents: read`, no environment secrets and SHA-bound checkout. Cosign is fetched into a disposable directory with an exact SHA-256 release asset match. Test-only key material is discarded automatically. The telemetry server only listens on localhost with a dynamic port and synthetic data.

## Execution and acceptance

```sh
node --test scripts/oss/telemetry/otlp-protocol.test.mjs
python3 scripts/oss/provenance/synthetic_cosign.py
```

These commands must run on a **trusted nonproduction development machine** with network access for the pinned Cosign asset. The installation does not persist outside the test's temporary directory.

Require exact PR-head CI success, both positive/negative outcomes, independent reviewer assessment, release-origin and license checks, and separate human acceptance. Do **not** merge or deploy without authorization. A failing experiment remains FAILED/BLOCKED, not silently waived.
