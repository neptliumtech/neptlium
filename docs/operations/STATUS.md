# Public Status Operations

**Status:** TRANSITION — implementation is in draft PR #330; it is not merged or deployed. Production configuration and runtime behavior are not verified by this source change.

## Public contract

The public Status application consumes only `GET /v1/public/status` from its configured API origin. Production Vercel defaults to `https://api.neptlium.com`; Preview and local environments require an explicit `NEPTLIUM_PUBLIC_STATUS_API_URL` and never fall back to production. Configured remote origins must use HTTPS and the exact public-status path; plain HTTP is accepted only for localhost during local development. The route is unauthenticated and read-only, uses the API's shared rate-limiter infrastructure with a dedicated 300-requests-per-minute bucket, and returns non-cacheable JSON. The Status application fetches it server-side with a seven-second timeout and `cache: no-store`; a per-instance 15-second success cache, five-second failure cache and single-flight request coalesce page traffic. Browser code receives only the normalized public projection. The API applies a dedicated 300-requests-per-minute read bucket for this endpoint, separate from the general API read bucket.

The response is an allowlist with:

- `generated_at`: time the public projection was generated;
- `overall`: `operational`, `degraded`, or `unknown`;
- `services`: exactly eight public service records containing only `id`, `name`, `status`, and `checked_at`.

Public states are deliberately narrower than incident-management states:

| Public state | Meaning |
| --- | --- |
| `operational` | A current, fresh HTTP reachability probe returned a successful response, or the public API status route itself completed successfully. |
| `degraded` | A current, fresh HTTP reachability probe returned an HTTP error. |
| `unknown` | The signal is absent, unsupported, not configured, stale, unavailable, malformed, or failed. |

The overall state is `degraded` when at least one mapped service has a current degraded signal; it is `operational` only when all eight services are operational; otherwise it is `unknown`. This prevents an incomplete signal set from producing an all-operational claim.

## Reviewed service mapping

| Public ID | Public label | Existing source | Current interpretation |
| --- | --- | --- | --- |
| `website` | Neptlium Website | `web` probe | Fresh reachability only |
| `capital` | Neptlium Capital | `capital` probe | Fresh reachability only |
| `treasury` | Neptlium Treasury | `treasury` probe | Fresh reachability only |
| `api` | Neptlium API | Successful completion of `/v1/public/status` | API route reachability only; not database or financial readiness |
| `pay` | Neptlium Pay | `pay` probe | Fresh reachability only |
| `provider_ingress` | Provider Ingress | No approved public probe | Unknown |
| `notifications` | Notifications | No approved public probe | Unknown |
| `documents` | Documents | `docs` probe | Fresh reachability only |

The existing monitor's `admin` and `status` observations are not public categories and are not published. No provider credential, deployment state, capability declaration, database readiness, governed-financial-storage readiness, provider readiness, private hostname, HTTP status code, latency, or internal failure reason is exposed.

## Signal source and freshness

The public route reuses `createProductHealthMonitor` from `apps/api/src/product-health.ts` through the same in-process shared reader used by the Admin overview. There is one probe/cache authority per API process, not a separate public monitor.

- Probe targets remain optional server-side `NEPTLIUM_PRODUCT_HEALTH_TARGETS` entries; no endpoint is hard-coded or inferred.
- Only HTTPS targets without embedded credentials are accepted by the existing parser.
- Existing target probe timeout: 3 seconds; the shared API readiness check has a 5-second deadline.
- Existing monitor cache TTL: 60 seconds. The Status server's 7-second fetch deadline allows the bounded readiness check to complete.
- The Status app's per-instance cache is 15 seconds for valid snapshots and 5 seconds for unavailable snapshots; concurrent requests share one in-flight fetch.
- A public `operational` or `degraded` result requires a fresh observation and a valid observation timestamp.
- Stale, missing, unconfigured, invalid, timed-out, or failed observations become `unknown`.
- Probes remain GET-only and discard response bodies. The implementation adds no provider SDK or provider-specific API operation; operators must configure only Neptlium-owned application health endpoints, never provider endpoints. Probes do not execute payments, create wallets, mutate customer records, or alter financial state.
- The public projection independently checks that a timestamp is not in the future and is no older than the monitor's 60-second TTL. The Status server normalizer repeats the 60-second age check before rendering a non-Unknown state.

The API's internal `GET /v1/health` and `GET /v1/status` contracts are unchanged and are not consumed by the public Status page. The API row is labelled **Reachable** in the UI to distinguish route reachability from database, financial-storage or provider readiness. Their raw payloads must never be forwarded to public clients.

## Incidents and maintenance

**CURRENT:** No public incident history or maintenance schedule is published. This is not a claim that no internal incident or maintenance exists.

**TARGET:** Incident and maintenance publication belongs to an authorized operator workflow in `apps/admin`, enforced and persisted by `apps/api`, with server-owned role checks, durable audit history, and explicit human publication approval. Any required forward migration needs separate authorization. Provider-originated messages cannot directly publish public incidents.

## Availability history

No uptime percentage, SLA, historical availability, or uptime chart is calculated or displayed by this foundation. Durable observation retention and availability calculations are a later workstream requiring separately reviewed persistence, retention, calculation provenance, and migration authorization.

## Design and safety

The Status application consumes the canonical NXS tokens from `@neptlium/ui/styles/tokens.css`; it does not define a local brand palette. No database migration, production environment change, provider configuration, credential, deployment, financial operation, or incident publication is included in the implementation.
