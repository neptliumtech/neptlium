# Public website reviewer evidence

Run the existing Playwright suite against an isolated production build. The HTML report contains route link inventories, accessibility trees, navigation timings, layout measurements and light/dark screenshots. Reviewer journeys add masthead, navigation and footer captures. Review exact commit and viewport before acceptance.

Required human review: identity legibility, navigation discoverability, footer density, financial disclosure clarity, typography, imagery, keyboard focus, contrast and responsive composition. Compare with benchmark sites using equivalent viewport and task. Record defects and retest after remediation.

Browser assertions and accessibility trees are not WCAG certification. Navigation timings are not field Core Web Vitals. No financial actions or external account flows are executed by this evidence collection.

## OSS-10B reproducible review

From the workspace root run `pnpm install --frozen-lockfile`. In apps/web run
`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:unit` and `pnpm build`
in sequence. Builds regenerate .next/types. Use a separate `pnpm analyze`
build for .next/analyze/client.html and nodejs.html. Compare parsed and gzip
bytes separately. Never publish server reports on the public site.

Use the production Web and isolated App servers from web-preview-browser-qa.yml.
Run `pnpm exec playwright test` for the entire matrix or `pnpm test:a11y` for
the accessibility subset. The shared registry covers 44 routes at this revision.
Inspect the axe JSON attachments for violations and incomplete checks in both
themes at 320, 360, 390, 430, 768, 1024, 1280 and 1440 CSS pixels. Review the
navigation, audience choice, invalid and valid example amounts and Treasury
states. Retain manual keyboard, screen reader, zoom and contrast review for
WCAG 2.2 AA acceptance. Automated success alone cannot certify conformance.

For local development enable verbose console messages, interact with the page
and hide the tab to flush metrics. Only LCP and INP in milliseconds and CLS
as a unitless score are logged. No route, identifier, raw entry or remote
collector is needed. Development timing is unsuitable for release thresholds.

### First matrix findings

[Run 52883364830](https://github.com/neptliumtech/neptlium/actions/runs/52883364830)
found a serious label-content-name-mismatch on the two candidate download
collections in all 16 brand page cases. Both accessible names now begin with
the complete visible label. Three 1024px continuity cases expected a desktop
navigation bar inside the existing 68rem disclosure breakpoint. Verify both
compact destinations and keyboard focus recovery at this width and retain the
desktop spacing, contrast and keyboard checks above it.

Initial Webpack analysis measured 280,612 gzip bytes across ten homepage
scripts and 437,647 across 84 static scripts, unchanged from the earlier build.
The largest shared chunk was 478,548 parsed bytes. Inspect shared UI imports
of motion and select components before optimizing. The server bundled both
tailwind-merge 3.3.1 and 3.6.0. No duplicate version was detected in the
client analyzer's pnpm paths. Do not force version convergence across apps.
