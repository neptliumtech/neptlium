# @neptlium/status

Public service availability and operational communications for Neptlium.

## Public health source

The server-rendered home route reads only `GET /v1/public/status` from the canonical API. The public response is an allowlisted projection of the shared API product-health monitor; it does not expose raw health/status payloads, database or governed-financial-storage readiness, provider configuration, private hostnames or probe diagnostics.

- Production Vercel defaults to `https://api.neptlium.com/v1/public/status`.
- Preview and local environments require an explicit server-only `NEPTLIUM_PUBLIC_STATUS_API_URL`; they never silently fall back to production.
- Remote configured endpoints must use HTTPS and the exact `/v1/public/status` path. Local development may use HTTP only for localhost.
- The page fetches server-side with a seven-second timeout and `cache: no-store`, then coalesces requests with a per-instance 15-second success cache and five-second failure cache. Missing or failed sources render Unknown.
- The API and Status normalizer enforce the 60-second freshness window. The public API uses a dedicated read-rate bucket so Status traffic does not consume the general API read allowance. Stale, missing, unsupported and malformed signals remain Unknown.
- Provider Ingress and Notifications remain Unknown until reviewed application-owned read-only sources exist.
- Incident history and scheduled maintenance are not yet published. No uptime percentage or historical availability is claimed.

See [Public Status operations](../../docs/operations/STATUS.md) for the complete service mapping, public response contract, freshness semantics and incident/maintenance target boundary.

## Design

The app uses the canonical NXS tokens and shared `ThemeProvider`/appearance boot script. Do not add application-local palettes or typography systems.

## Develop and validate

From the monorepo root, run the workspace scripts in [package.json](package.json):

```sh
pnpm --filter @neptlium/status dev
pnpm --filter @neptlium/status lint
pnpm --filter @neptlium/status typecheck
pnpm --filter @neptlium/status test
pnpm --filter @neptlium/status build
```

For local API integration, set `NEPTLIUM_PUBLIC_STATUS_API_URL=http://localhost:[api-port]/v1/public/status` after starting an isolated local API. Never point Preview at production implicitly.

See [deployment and rollback](../../docs/operations/DEPLOYMENT.md), [incident recovery](../../docs/operations/OPERATIONS.md), and the [design system](../../docs/experience/DESIGN_SYSTEM.md).
