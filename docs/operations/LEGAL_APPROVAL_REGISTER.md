# Public Web and Capital legal approval register

The [public document registry](../../apps/web/lib/content/legal.ts) identifies the published draft versions and effective-date status. Counsel and the release owner must record their determination against the version and jurisdiction before the applicable release. Draft-page rendering and noindex are engineering checks. They do not establish legal effectiveness.

| Document or obligation | Current state | Decision and reviewer | Release scope and gate |
| --- | --- | --- | --- |
| Privacy Policy | Draft, no effective date | Privacy counsel and owner confirm controller, lawful bases, retention, transfers, contact and effective text | Public Web and Capital enrollment. Approval or a documented determination of publication obligations is required before clearance. |
| Terms of Service | Draft, no effective date | Counsel and owner confirm contracting entity, governing law, service scope, eligibility and effective text | Public Web terms presentation and new Capital enrollment. Draft agreement acceptance is paused. |
| Cookie disclosures | Draft, no effective date | Privacy counsel checks the live cookie inventory, domain scope, durations and consent obligations | Public Web and account entry. Legal clearance is pending. |
| Financial and Digital Asset Risk Disclosures | Draft, no effective date | Compliance and counsel confirm actual product risks, restrictions and disclosures | Public claims and applicable financial enrollment require approval. |
| Electronic Communications and E-Delivery | Draft, no effective date | Counsel confirms delivery, consent and customer rights by jurisdiction | Blocks reliance on new e-delivery consent. |
| AML/KYC Policy Summary and eligibility | Draft, no effective date | Compliance and counsel confirm eligible customers, jurisdiction restrictions, program and verification requirements | Blocks relevant regulated enrollment and activity. |
| Complaints and Support | Draft, no effective date | Support owner and counsel confirm official address, response obligations and escalation options | Public legal clearance and applicable customer enrollment are pending. |
| Membership terms and availability | NXN-COM-001 design approved. Purchases unavailable. | Commercial owner and counsel approve publication, terms, eligibility and billing disclosures | Pricing presentation requires availability and legal clearance. Purchase and entitlement activation require separate authority. |
| Accessibility Statement | Published statement of aims | Accessibility owner verifies public claims and contact route | Public evidence review. Statement makes no formal certification claim. |

The [Capital enrollment control](../../packages/config/capital-enrollment.json) holds customer setup while there are no effective agreements. The App hides the draft acceptance form and guards its actions. The API enforces the hold on customer provisioning and completion. Existing sessions and the financial authority chain retain their existing boundaries. Reopening requires approved versions, effective dates, an auditable consent contract and an authorized release. Receipt of an authentication email does not enroll a Capital customer.
