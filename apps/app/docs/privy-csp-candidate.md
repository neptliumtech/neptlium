## Privy CSP candidate

The report-only policy follows the Privy implementation guide supplied by the project owner. This candidate declares enforced anti-framing, object and base URI restrictions in Next.js. The effective deployed baseline still requires comparison. The first-party API origin is included as a candidate. No optional Telegram, Solana, funding-kit or hCaptcha origins are enabled.

This is not a production-compatible policy certification. Next.js inline scripts, configured authentication origins, Stripe resources, custom Privy domains and other application resources require browser validation before enforcement. No reporting endpoint is configured; inspect browser console violations during staging tests. Do not collect raw reports without privacy review. Test login, hydration, wallet connection, funding, navigation and logout before enforcement. Revalidate after SDK upgrades. No financial activation is authorized by this change.

## Browser regression

Start the App locally with its approved development configuration, then run `pnpm --filter @neptlium/web exec playwright install chromium` and `pnpm --filter @neptlium/web exec playwright test --config playwright.app-security.config.ts`. Set NEPTLIUM_APP_BASE_URL to an approved staging origin if needed. Tests check delivered headers and cross-origin framing rejection. They do not certify authenticated wallet or funding flows. The existing Web workspace supplies Playwright without changing dependencies.
