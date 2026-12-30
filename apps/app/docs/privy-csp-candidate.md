## Privy CSP candidate

The report-only policy follows the Privy implementation guide supplied by the project owner. Existing enforced anti-framing remains unchanged. The first-party API origin is included as a candidate. No optional Telegram, Solana, funding-kit or hCaptcha origins are enabled.

This is not a production-compatible policy certification. Next.js inline scripts, configured authentication origins, Stripe resources, custom Privy domains and other application resources require browser validation before enforcement. No reporting endpoint is configured; inspect browser console violations during staging tests. Do not collect raw reports without privacy review. Test login, hydration, wallet connection, funding, navigation and logout before enforcement. Revalidate after SDK upgrades. No financial activation is authorized by this change.
