# Public benchmark review — 2026-12-30

Scope: public homepage content and navigation extracted from current official sites. This is a source-based information architecture review, not a rendered comparison, independent acceptance or performance measurement. No competitor assets, claims or code are adopted.

| Reference | Observed pattern | Neptlium acceptance task |
| --- | --- | --- |
| [USDC](https://www.usdc.com/) and [Circle](https://www.circle.com/usdc) | Use-case stories, issuer reserve evidence, education, distinct partner and developer paths | Locate digital asset education and issuer-specific risk context from Portfolio; do not imply issuer affiliation or verified reserves held by Neptlium |
| [Fidelity](https://www.fidelity.com/) | Separate investment, account, planning and educational navigation | Find Investments research independently of digital asset Portfolio |
| [Apple](https://www.apple.com/) | Product-led sections with short messages and distinct informational and acquisition actions | Verify product story hierarchy and distinguish learn from access |
| [Stripe](https://stripe.com/) | Product, solutions, developer and resource categories; contextual examples | Find payments capabilities and documentation without confusing demonstration with execution |
| [Mercury](https://mercury.com/) | Business finance categories and explicit demonstration entry | Locate treasury and synthetic obligation example without account access |
| [BlackRock](https://www.blackrock.com/us/individual) | Audience and jurisdiction selection; asset-class and investment categories | Verify institutional and individual research routes, with appropriate eligibility and risk context |
| [UBS](https://www.ubs.com/global/en.html) | Audience-specific client access and institutional research | Find relevant company, institutional and client access information without unsupported claims |
| [Revolut](https://www.revolut.com/) | Personal/business distinction and contextual acquisition paths | Locate each audience's journey and distinguish public education from restricted account functionality |
| [Vercel](https://vercel.com/) | Organized product, developer, resource and enterprise routes | Find infrastructure, developer docs and contact paths with no obsolete destinations |

For each task, independent reviewers should record exact commit, viewport, theme, route, interaction count, task completion, screenshots, defects and remediation. Test equivalent benchmark journeys without signing into accounts or initiating transactions. Evaluate keyboard navigation and reduced motion separately. Claims about visual parity, motion quality, accessibility conformance or measured performance remain unaccepted until supporting evidence is inspected.

The previous exact-head browser failure was a strict locator ambiguity introduced by the new Portfolio comparison: baseline and modeled figures legitimately share the initial value. Commit c301a1bcfe516a5103e6fe8e1e2ca215cc4fd088 scopes the existing baseline assertions to the labeled portfolio total while preserving the value assertion. New comparison and reviewer-capture tests passed on all five configured viewports in the preceding run; the complete browser suite must rerun on the corrected head.
