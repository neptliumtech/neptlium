# Deposit and Account Funding Architecture

**Status:** Approved target architecture. Source presence does not prove provider eligibility, live asset/network support, settlement, or production capability.

## Product goal

Deposit becomes a first-class authenticated workflow with the clarity of a top-tier consumer finance/custody product while preserving Neptlium's institutional truth boundaries.

Canonical route: `/dashboard/deposit`.

The first screen contains two large choices:

- **Deposit crypto**
- **Deposit USD**

No rail is shown as available unless the API capability response allows it for the current user, jurisdiction, provider environment, compliance state and product configuration.

## Crypto deposit flow

### 1. Choose asset and network

Target product matrix:

| Asset | Network |
| --- | --- |
| USDT | TRON / TRC-20 |
| USDC | Base |
| BTC | Bitcoin |
| ETH | Ethereum |
| LTC | Litecoin |
| SOL | Solana |

Asset and network are always an explicit pair. The client must never infer a network from the asset symbol.

This matrix is a target catalog, not a claim that every pair is currently supported by the existing provider stack. The API capability registry is the source of truth for what may actually be selected.

### 2. Create deposit intent

The client sends a governed request such as:

`POST /v1/deposits/intents`

```json
{
  "rail": "CRYPTO",
  "asset": "USDC",
  "network": "BASE"
}
```

The server authenticates the Supabase Auth session, resolves the Neptlium principal, validates compliance/limits/capability and creates an idempotent deposit intent.

### 3. Display instructions

The API returns server/provider-issued deposit instructions. The browser never generates an address.

Required instruction fields include:

- exact asset and network;
- destination address;
- optional memo/tag when required;
- QR payload or canonical payment URI;
- minimum/maximum or provider limit information when applicable;
- network confirmation expectations;
- address rotation/expiry metadata where applicable;
- explicit warning: send only the selected asset on the selected network.

The UI shows a large QR code, copy-address control, network badge and concise instructions. QR generation should happen locally from the exact API-returned payload; do not send customer deposit addresses to an external QR service.

### 4. User-submitted evidence

After sending, the user may submit:

- transaction hash / transaction ID;
- optional receipt/supporting document;
- optional note.

The UI action is **Done** or **I sent the funds**. It does not credit the account. It records evidence and opens the pending deposit detail.

Hash syntax is validated by network, but syntactic validity is not settlement proof.

### 5. Observation and settlement

Canonical progression:

`INSTRUCTIONS_ISSUED` → `AWAITING_TRANSFER` → `OBSERVED` → `CONFIRMING` → `REVIEW` (when required) → `SETTLED` → `RECONCILED`

Failure/reversal states include `FAILED`, `RETURNED`, `REJECTED`, `EXPIRED`, and `RESTRICTED` where applicable.

Provider/webhook/chain observation confirms the transaction. Only server-authorized ledger posting and reconciliation make funds canonically available.

## USD deposit flow

### 1. Enter amount

The user chooses **Deposit USD**, enters the amount, reviews limits/fees and continues.

### 2. Create governed USD funding intent

`POST /v1/deposits/intents`

```json
{
  "rail": "USD",
  "asset": "USD",
  "amount": "2500.00"
}
```

The API validates identity, compliance, jurisdiction, limits, idempotency and current provider capability before creating any Stripe object.

### 3. Stripe payment flow

When separately implemented and certified, the API creates the appropriate Stripe payment/funding object and returns only the client-safe fields needed to complete Stripe's flow.

The browser never handles Stripe secret keys. A client success callback is not settlement evidence.

### 4. Webhook, posting and reconciliation

Signed Stripe webhook → durable provider inbox → idempotent claim → payment/funding evidence → policy/compliance checks → canonical ledger posting → reconciliation → available balance.

**Current source does not enable Stripe capital funding.** Existing Stripe webhook work handles subscription billing only. USD deposit must remain unavailable until a separate reviewed Stripe capital-funding contract, compliance approval, webhook handling, ledger posting and reconciliation implementation are complete.

## API contract

Target endpoints:

- `GET /v1/deposits/capabilities`
- `POST /v1/deposits/intents`
- `GET /v1/deposits/:id`
- `GET /v1/deposits/:id/instructions`
- `POST /v1/deposits/:id/evidence`
- provider-specific signed webhook endpoints

Every mutation requires an idempotency key. The API, not the UI, owns capability and state transitions.

## Capability response

The capability response should be explicit and user-specific. Example shape:

```json
{
  "crypto": [
    { "asset": "USDC", "network": "BASE", "state": "ENABLED" },
    { "asset": "BTC", "network": "BITCOIN", "state": "NOT_CONFIGURED" }
  ],
  "usd": { "provider": "STRIPE", "state": "NOT_CONFIGURED" }
}
```

The UI renders only the capabilities the server says are available; disabled targets may be omitted or shown as unavailable according to product policy.

## Provider adapter architecture

The application UI must not encode provider-specific assumptions about Alchemy, TRON, Bitcoin, Litecoin, Solana or Stripe directly into product state. `apps/api` exposes a normalized capability/deposit contract and reviewed provider adapters implement each supported rail behind it. Circle is not an approved new dependency and is being retired.

Privy is not a deposit rail, deposit-address provider, or chain observer. It is the selected target for customer-controlled wallet ownership evidence only. A Privy wallet must not create or activate a deposit route; any route must be separately created and validated by Neptlium's governed API using an approved address provider, chain observer, policy, and reconciliation path.

Network-specific observers and address providers can be added independently while keeping one customer deposit model.

## Document handling

Evidence uploads require a governed document API. Files must be scanned, size/type constrained, encrypted and associated with the authenticated principal + deposit intent. Uploading a document or hash never changes the deposit to settled by itself.

## Dashboard integration

The dashboard should expose quick actions near the balance summary when capability permits:

- Deposit
- Withdraw
- Transfer

Deposit opens `/dashboard/deposit` directly. The overview and Capital Account then show pending deposits separately from available balance.

## Security invariants

- Supabase Auth authenticates every deposit request.
- The server derives the principal; clients never choose owner IDs.
- Deposit addresses are provider/server-issued, never browser-generated.
- Asset and network are explicit and validated.
- Compliance, sanctions, velocity, amount and jurisdiction policies are server-side.
- Webhooks use official signature verification and replay protection.
- User-submitted hashes/receipts are evidence only.
- Pending deposits never inflate available balance.
- Stripe browser completion never self-credits USD.
- Canonical availability requires durable posting and reconciliation.

## Design direction

The workflow should be extremely clean: restrained Neptlium surfaces, one decision per step, large readable asset/network rows, strong copy controls, a clear status timeline, and no cluttered exchange-style charts inside the deposit wizard.

## Stripe crypto onramp — proposed integration (2026-12-16)

**CURRENT:** No Stripe onramp session endpoint or customer checkout is enabled. Stripe onramp access requires application approval, including sandbox access; it is separate from Stripe billing and USD funding.

**TRANSITION:** `apps/api/src/stripe-onramp-prefill.ts` prepares the form-encoded Stripe session parameters from an authenticated principal's authorized USDC/Base intent and its exact active deposit route. It locks the wallet and restricts both asset and network. A mismatched owner, intent, environment, pair, state, missing/inactive route, memo or malformed address fails closed. This module is not exposed as a route or wired to provider execution. A governed destination is not necessarily a personally owned wallet. No user identity, payment details or private key is sent by the module.

**TARGET:** After Stripe approves the exact destination and custody model, implement a separate idempotent, authenticated session-mint command through the existing API boundary. Derive jurisdiction and eligibility from verified policy, record affirmative acceptance of the effective Neptlium terms and the applicable Stripe and ramp partner agreements, establish explicit customer confirmation and legal disclosure, verify destination state and attribution at mint, durably bind Stripe session ID to the owner and intent, and pass only safe session data to the customer. Use Stripe's hosted onramp or its reviewed embedded UI; the provider must receive the locked destination parameters server-side. Signed onramp status events and independent Alchemy delivery evidence must be associated with the exact intent and reconciled before any posting/availability. Handle expiry, retry, duplicate events, mismatches, refunds and disputes without altering canonical balances from a client callback.

No provider calls, flags, migrations, Stripe products or financial transactions are authorized by this preparation. Sandbox certification, eligible active routes, provider approval, legal review, independent review and production authorization remain release gates.

References: [Stripe embedded onramp preparation](https://docs.stripe.com/crypto/onramp/embedded#prepopulate-onramp), [Stripe-hosted onramp](https://docs.stripe.com/crypto/onramp/stripe-hosted), [supported networks](https://docs.stripe.com/stablecoins/availability), [Stripe service terms](https://stripe.com/legal/ssa-service-terms).
