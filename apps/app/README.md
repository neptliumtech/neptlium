# @neptlium/app

Authenticated customer application for `app.neptlium.com`.

## Authentication

Supabase Auth is the sole browser authentication and session authority.

- Shared Supabase SSR/browser clients own application identity context and session refresh.
- Protected customer routes require a valid Supabase session.
- `/auth/sign-in` and related account entry surfaces use the native Supabase Auth flow.
- Authenticated requests to `api.neptlium.com` use the current Supabase access token.
- Browser-safe Supabase configuration is limited to the project URL and publishable key; service-role credentials never belong in this application.

First authenticated entry provisions or resolves the stable Neptlium principal through the governed API boundary. Existing canonical ownership is preserved through the forward Supabase-auth cutover; new users receive normal account provisioning and continue to onboarding.

## Data boundary

`api.neptlium.com` is the customer product and financial authority consumed by this application. The server-only API client validates the current Supabase user/session, forwards the access token as a bearer token, adds request correlation, uses bounded timeouts, retries reads only, and never manufactures financial state.

Supabase Auth identifies the user. Neptlium server authorization determines what that user may do. Browser authentication never grants financial execution authority.

## Product truth

- Unknown is not zero.
- Pending is not settled.
- Provider observation is evidence, not canonical balance.
- Browser success is not financial execution.
- Consequential operations remain server-authorized, idempotent, audited, posted, and reconciled before they become canonical.

## Environment

See `.env.example`. Required identity variables are the browser-safe Supabase project URL and publishable key plus the canonical application/API origins.

## Commands

```sh
pnpm --filter @neptlium/app dev
pnpm --filter @neptlium/app typecheck
pnpm --filter @neptlium/app lint
pnpm --filter @neptlium/app test
pnpm --filter @neptlium/app build
```

Architecture: [`docs/product/CAPITAL.md`](../../docs/product/CAPITAL.md), [`docs/platform/IDENTITY.md`](../../docs/platform/IDENTITY.md), and [`docs/financial/FUNDING.md`](../../docs/financial/FUNDING.md).

### Authenticated Capital browser test

Run `pnpm --filter @neptlium/app test:capital-browser` with Chromium installed at /usr/bin/chromium or set CHROMIUM_PATH to its executable. Run in an isolated checkout without another Next.js process. The test starts temporary loopback Auth and API fixtures and exercises the sign-in UI, account details, partial history recovery, movement review, responsive layouts and revoked sessions. It uses synthetic data and rejects unexpected financial writes.

Capital movement review uses the selected network's canonical spendable amount and governed precision. It rejects negative amounts, excess precision and insufficient availability, and shows only a pre-fee remainder. Switching routes clears the amount and destination. A verified destination and passing local review do not authorize a transfer.

The authenticated deposit test covers pending instructions, a mismatched network and refresh against the same synthetic intent. Both deposit surfaces suppress addresses until the selected capability, intent, asset and network match. Base also requires a nonzero 20-byte address. These checks do not establish custody or settlement.
