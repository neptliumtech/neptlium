# NPT-CX-001 Personal movement review

Baseline `eec52a40d6918759ad269eb3d10593faab9eea37`. The prior Transfer and Withdraw routes redirected customers to Capital. Overview displayed disabled buttons. The Capital Account presented a passive review without validating the amount.

The [Transfer](../../../../apps/app/app/dashboard/transfer/page.tsx) and [Withdraw](../../../../apps/app/app/dashboard/withdrawals/page.tsx) journeys now allow digital asset and network selection, an existing verified destination, amount entry and a server-validated review. The server re-reads the available canonical balance and compares exact atomic amounts. The account's destination manager supports entering a candidate for verification. The [financial API](../../../../apps/api/src/financial-routes.ts) serves owned movement history and record details with the governed precision for the recorded pair.

| Route or interaction                                                                                        | Evidence                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Overview → Transfer or Withdraw                                                                             | PASS in Chromium with existing Overview actions at 390px, 768px and 1440px.                                              |
| Select asset/network and verified destination, enter amount, reject over balance, edit and return to review | PASS in Chromium with an isolated canonical balance and valid destination fixture. Exact decimal conversion unit-tested. |
| Review amount and available funds, missing fee quote, restricted authorization                              | PASS in Chromium. No submission action is exposed.                                                                       |
| Movement history, status and details, then return                                                           | PASS in Chromium with a fixture movement in Submitted state.                                                             |
| Direct foreign movement link, no destination, and destination manager handoff                               | PASS in Chromium with a separate authenticated fixture. API ownership regression also passed.                            |

App suite passed 213 tests. API suite passed 321 tests with 13 skips. Filtered lint, type checks and production builds passed. Screenshot fixtures [mobile](movement-mobile.png), [tablet](movement-tablet.png) and [desktop](movement-desktop.png) use the production Next.js build and an isolated in-memory API fixture.

**Experience acceptance remains partial.** This candidate implements the digital asset review and owner-scoped movement detail. The next work is authoritative destination-network verification and fee quotes. Other transfer and withdrawal methods, security authorization, submission, settlement receipts and live acceptance remain open. Existing financial flags were preserved. No hosted financial operation was invoked.
