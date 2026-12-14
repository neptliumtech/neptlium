# Neptlium product hierarchy

**Neptlium** is the company and platform brand. The canonical authenticated customer application is `apps/app` at `https://app.neptlium.com`.

## Customer account experiences

| Experience | Financial owner           | Responsibilities                                                                                                                              |
| ---------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Personal   | Stable individual owner   | Accounts, permitted funding and movement, Portfolio, Investments, activity, records, security and membership                                  |
| Business   | Stable organization owner | Organization creation and verification, memberships, authorized accounts and operations, Treasury, payments, expenses, policies and reporting |

Personal routes exist today. Business is the target in the same application. One person may have access to both experiences and multiple organizations after the server resolves their memberships and permissions. The [account boundary](ACCOUNT_BOUNDARIES.md) governs context and financial isolation.

## Products and capabilities

- **Portfolio** is the dedicated digital asset experience. It covers asset holdings, asset details, valuation and exposure with source and freshness evidence.
- **Investments** is a separate financial product covering discovery, company research, enrollment and investment positions. Offers, eligibility, authorization, execution and recordkeeping require their own evidence.
- **Treasury** is a Business capability covering organizational liquidity, counterparties, payments, approvals, policy, reconciliation and reporting. The existing `apps/treasury` surface remains available for existing flows during the transition. The [Treasury parity gate](ACCOUNT_BOUNDARIES.md#treasury-migration-parity) governs cutover.
- **Institutional** is a planned commercial segment and a membership tier with custom terms. Provisioning an institutional account structure requires its own approved legal and authorization model.

## Supporting surfaces

[Web](../../apps/web) presents the company and its solutions. [Pay](PAY.md) presents payment and collection journeys. [Admin](../operations/ADMIN.md) supports authorized operators. [API](../architecture/API.md) enforces identity, policy and financial commands. Docs and Status provide developer and operational information. See the [surface inventory](SURFACES.md) for entry points and current evidence.

## Compatibility

Use Personal and Business for account experience labels. Keep the existing resource IDs, owner types, package keys, routes and API and migration identifiers while consumers depend on them. Document their current behavior in source and implementation contracts. Changes to URLs, public links and deployment mappings require compatibility and independently reviewed cutover evidence.
