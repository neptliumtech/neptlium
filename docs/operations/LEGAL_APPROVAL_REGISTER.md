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

## Owner decisions for this release candidate

| Surface | Candidate public treatment | Owner decision required |
| --- | --- | --- |
| Public Web and contact | Information, educational research and inquiries. Draft legal pages remain visibly identified. | Approve publication scope, jurisdictions, contact ownership and response obligations with counsel. |
| Capital account entry | The site links to registration and sign-in on the App origin. Registration verifies an identity email. Governed customer setup is paused. | Approve whether identity registration may remain exposed while enrollment is paused, including the effective privacy notice at collection. |
| Capital investments, portfolio and allocation | Public research and product explanations. Account-specific information remains governed by the App and API. | Confirm the permitted claims and eligibility language with compliance. Identify any verified live capabilities and their restrictions before changing the public availability language. |
| Treasury and Pay | Conditional access and product inquiries. Illustrated workflows describe capabilities subject to eligibility and availability. | Confirm which journeys, customers and jurisdictions may be advertised, with compliance and operational evidence. |
| Institutional | Planned, with a contact route for inquiries. | Approve inquiry positioning and claims with counsel. |
| NXN-COM-001 memberships | Approved commercial direction and tier presentation. Purchases, billing and entitlement activation are unavailable. | Approve public pricing disclosures with counsel. Authorize billing or entitlement changes separately after their own acceptance. |

For each approved item, record the source version or commit, published text, authorized jurisdictions and audience, approving counsel or compliance reviewer, accountable owner, decision date, effective date and release scope. If counsel determines a draft may be published in a limited scope, record that determination and the treatment of those pages in indexing and registration links. Public publication, identity data collection and financial enrollment are separate decisions. A missing decision leaves the applicable gate open.
