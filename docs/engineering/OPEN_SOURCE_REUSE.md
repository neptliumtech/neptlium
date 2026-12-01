# Open-source reuse registry

Baseline: 2026-12-01. Repository-level license metadata is preliminary, not legal clearance. Revisions are observed upstream heads, not approved dependency pins.

| Upstream | Observed revision | Reported license | Candidate use |
|---|---|---|---|
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | c1ead5c92572ce6e95dc7bb3221feaf2b3aa59a7 | MIT | Web/Capital accessible primitives |
| [tremorlabs/tremor](https://github.com/tremorlabs/tremor) | ca4d588f47820ff3d514d37fa4ee08a4222dec11 | Apache-2.0 | Capital charts |
| [stripe-samples/checkout-one-time-payments](https://github.com/stripe-samples/checkout-one-time-payments) | c834ba3ae155bd77a6aeb5879b58edd6a944af00 | MIT | Pay official integration patterns |
| [formancehq/ledger](https://github.com/formancehq/ledger) | cb226484d8e1d37286fbe1968bec4bdba8a3762c | MIT | Treasury ledger patterns only |
| [juspay/hyperswitch](https://github.com/juspay/hyperswitch) | 44f6e70169ec482ffbabb2c1cfc7c5acd4d0f6f3 | Apache-2.0 | Pay lifecycle patterns only |
| [obra/superpowers](https://github.com/obra/superpowers) | 22f0b463e7a5e579904dd6211a520321035526f7 | MIT | Engineering methodology |
| [midday-ai/midday](https://github.com/midday-ai/midday) | 51587319f26a0ffaa9dfccab1920373cb65689b7 | AGPL-3.0 | Architecture study only |
| [ghostfolio/ghostfolio](https://github.com/ghostfolio/ghostfolio) | c26c3936fcdc7fae6e235a53937a40b951a50a0b | AGPL-3.0 | Architecture study only |
| [twentyhq/twenty](https://github.com/twentyhq/twenty) | 6a33ebb2db8f9e13a5d472feb918a07a01e0e403 | NOASSERTION | Hold pending license audit |

## Adoption gates

1. Inspect exact module and license text, notices, transitive dependencies and security advisories before importing code. Preserve required attribution and notices. AGPL candidates are architecture-study only pending legal clearance; unresolved licenses block copying.
2. Compare existing shared UI and chart primitives before adding dependencies. Prefer compatible existing components. Record module path, exact revision, license, modifications, dependency impact and reviewer in the adopting PR.
3. Web: preserve Solutions-first navigation, seven divisions, Contact Sales, direct Capital access, keyboard and responsive acceptance. Capital: preserve authoritative API projections, unknown versus zero, tenant isolation and disabled unauthorized execution. Charts must not invent data.
4. Pay: retain Stripe; study payment lifecycle without adding processors. Treasury: preserve canonical ledger and ownership controls. No parallel financial authority. Supabase, Alchemy, Resend, Vercel and GitHub remain established infrastructure. Circle excluded.
5. Run lint, typecheck, tests, build and relevant browser acceptance. Independent review and protected release remain mandatory. Registry does not authorize deployment or financial operations.

## Status

Candidate discovery only. No module-level clearance, dependency installation, copied code or runtime certification yet. Corporate Web PR #191 and Capital PR #192 remain independent delivery workstreams. CEI is supporting infrastructure, not a prerequisite for product changes.

## NEI acquisition records

Apply [NEI](NEI.md) before adoption. Extend this registry with evidence-backed capability, exact source revision, authorization/license, limitations, owning consumers, implementation and validation status, and measured lifecycle costs where available. Candidate entries do not authorize installation or production use.
