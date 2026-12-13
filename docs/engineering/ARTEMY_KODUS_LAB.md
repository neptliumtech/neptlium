# Artemy stage 05 — Kodus secondary independent-review evaluation

Research snapshot: `kodustech/kodus-ai` main `0d7191975d37c10ea5f71bef76ac1b292a7e23d8`, dated 2026-12-13. The monorepo states a **dual license**: community files AGPL-3.0, separately named Enterprise Code under its own license; inspect `license.md` and `license_ee.md` before modifying/deploying. The Kodus CLI package has a separate MIT license and its current source package version is 0.4.23; the isolated npm smoke test pins the verified published `@kodus/cli@0.4.22`.

**Important architecture:** the CLI sends code diffs to its selected Kodus API. Running `kodus review` against Neptlium source without approved privacy, authentication and model configuration would expose source to a third party. Therefore this lab runs only `--help`, no source upload, remote AI query, team API key, GitHub write token or fix. This is a *CLI install smoke*, not a completed independent review.

A self-hosted Kodus service requires Docker/Compose, PostgreSQL, MongoDB, RabbitMQ, 8+ GB RAM, a Git webhook endpoint, authentication and a BYOK model endpoint; this stack is **not** installed in the existing financial runtime. A private single-tenant sandbox with reviewed AGPL/Enterprise component terms is required for a genuine second model review. Evidence should be sourced to exact candidate head SHA, exact diff digest, model name/digest, different model/inference operator and signed results; rejected if stale or missing.

Release gates:
1. Stage 03 local Ollama inference demonstrates **only** that a model responded to fully synthetic prompts. Results may include false negatives and false positives; no money or identities.
2. Stage 04 synthetic financial/security fixture coverage must enumerate tenant bypass, ledger reversal and webhook replay, preserve response hashes and fail closed on missing cases.
3. Stage 05 Kodus **CLI installation** alone is not secondary-review qualification; independent full-stack inference and adversarial comparison are still BLOCKED.
4. Neither AI may approve, merge, activate providers, run migrations, deploy or satisfy Neptlium's eligible human approval policy.
