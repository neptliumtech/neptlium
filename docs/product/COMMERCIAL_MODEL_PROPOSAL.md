# NXN-COM-002 — Commercial model replacement proposal

**Status:** Executive pricing approved December 16, 2026. Benefits and activation remain subject to review. Not a purchasable offer or entitlement specification. Sandbox implementation is isolated; no hosted migrations, provider resources, permissions or payment features are activated.

Replace the five-tier NXN-COM-001 proposal (Essential, Premium, Private, Signature, Institutional) with a free entry and two optional software subscriptions. Retain enterprise contractual pricing, separate from individual financial access.

| Membership | Monthly USD | Annual USD | Proposed software benefits |
| --- | ---: | ---: | --- |
| Essential | Free | Free | Core account access and financial tools |
| Plus | 9 | 90 | Enhanced portfolio insights, reporting and analytical tools |
| Pro | 19 | 190 | Advanced intelligence, portfolio analysis and productivity tools |
| Institutional | Custom | Custom | Enterprise integrations, treasury software and organizational requirements |

The annual charge is a single annual payment (equivalent to ten monthly charges). No mandatory paid membership for ordinary access, records, complaints or lawful withdrawal. Product availability, eligibility and financial permissions remain independent of membership. No promised financial returns, execution, investment advice, custody or access to regulated services.

Revenue lines: voluntary software subscriptions; business software/service agreements; enterprise licensing and integrations; separately approved and disclosed transaction-service fees where permitted. Customer funds and platform revenue must remain separate.

Before activating: record executive approval of benefits, validate feature availability and costs, reconcile open #252/#225/#257 plans and entitlement contracts against the new proposal, preserve historical subscriptions and immutable price IDs, create separate approved Stripe Products and monthly/annual Prices for each paid plan only in the approved environment, implement explicit consent, cancellation, lifecycle/refund/dispute webhooks and server-owned entitlements. Stripe Tax remains disabled by prior executive direction; confirm obligations before selling. Do not rewrite applied migrations or publish existing legacy plans as purchasable.

The shared catalogue source is `packages/config/membership-catalog.js` on the membership candidate. App and Web display the same proposal without enabling purchases.


## Isolated implementation

The API exposes the same display catalogue at GET /v1/billing/plans and returns an authenticated, explicitly NOT_CONFIGURED status at GET /v1/billing/membership. It does not infer any new entitlement from the legacy free/pro/elite records.

The candidate migration creates test-only, service-owned customer/checkout bindings. One owner has one immutable checkout reservation until a future reconciled lifecycle is implemented. The sandbox adapter validates the Stripe test price's currency, integer amount, recurring interval and mode against the approved catalogue; it reserves a bound customer/price before opening a test checkout, and durably binds the returned session before releasing its URL. Its return path is local only. A failed ambiguous reservation older than 23 hours must be reconciled rather than blindly recreated. No production checkout route is registered.

NXN-COM-002 metadata is an isolation marker, not entitlement evidence. The legacy subscription handler refuses live versioned events and does not write legacy pro/elite grants for versioned test events. For activation a new signed and durable subscription lifecycle must independently reconcile provider customer, subscription, immutable Price, period, payment and refund/dispute state; establish actual features and owner-bound grants; implement cancellation and payment recovery; validate the effective agreement and taxes; and pass protected Dev, independent review, and separate production release gates. Neither a Checkout URL nor the return to Neptlium grants access or moves funds.
