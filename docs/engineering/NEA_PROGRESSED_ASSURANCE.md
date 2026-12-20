# NEA-03 — progressive engineering assurance (proposed)

This is an advisory contract to separate evidence stages, not a replacement for
NEA-01, NEA-02, Artemy, GitHub protection, reviewer requirements or the release
governance. No status publication, environment permission or approval changes.
The included pure Python model accepts only evidence already verified by a
future trusted collector; fixtures are not live evidence.

## Resolve the circular dependency

| Stage | Evidence needed | What is still prohibited |
| --- | --- | --- |
| Source review | Exact PR/base/head/tree, applicable successful CI, independent packet review, exact-packet approval by a distinct eligible human, enforced protections | No hosted mutation or live funding |
| Dev admission | Source stage and explicit scoped migration authorization, exact isolated Dev environment, rollback plan | No arbitrary migration or production connection |
| Protected Preview | Dev schema evidence, build provenance, deployment protection | No finance activation |
| Sandbox acceptance | Signed Stripe delivery, authorized wallet ownership, sandbox reconciliation and negative security tests | No production authority |

Do not demand hosted runtime evidence before admission to the explicitly
authorized Dev stage. Do not call source acceptance operational readiness.
Do not treat a passing CI job as independent approval or a successful webhook
as a balance credit. Keep exact receipt identity through all stages.

A future implementation must verify genuine trusted GitHub run/attempt and
artifact digests, exact packet and eligible human reviewer identity, stale and
dismissed reviews, immutable candidate identity, code owner and branch protection,
isolated Dev project and Preview build, and runtime receipt provenance. These
are not proven by strings in the model. The local model compares identity
labels case-insensitively and rejects empty, non-string or surrounding-whitespace
labels; this only rejects ambiguous separation and does not prove identity. The
trusted collector must additionally bind the author's, dispatcher's and eligible
reviewer's immutable GitHub account IDs (not mutable login spelling), active
membership and the separate review-engine identity to exact receipts. The
current stricter gates remain authoritative until this is independently
implemented, reviewed and activated.
A workflow definition change requires a separately reviewed trusted-policy
transition; never accept candidate-controlled workflow receipts as independent
proof. Review source disclosure and bounded evidence collection before widening
the review packet.

Production remains disabled. A distinct production release decision, protected
environment, current exact merged revision, production controls and explicit
human authorization are required outside this proposal. A new candidate or
base invalidates prior candidate-specific evidence.

There is no authorization or financial execution code in this milestone.
