# Public website third-party review register

Baseline: fe4256a1a06a9513bd823a0c11ec050cf30ba93b.

No new package was required for the OSS-02 through OSS-08 increments. Native CSS, SVG and IntersectionObserver implement the new motion and quantitative comparisons.

| Component | Evidence | Outstanding review |
| --- | --- | --- |
| Next.js, React, React DOM, clsx, Lucide, tailwind-merge | Direct runtime manifest | Resolve installed versions and license texts from lockfile/install |
| Tailwind, PostCSS, TypeScript, Vitest, Playwright | Development manifest | Transitive license and advisory review |
| Shared UI: Radix, Framer Motion, cmdk, Sonner | Shared workspace manifest | Measure actual public client bundle inclusion |
| Simple Icons | Seven path source blob SHAs in social-icon.tsx | Verify upstream license at each revision and trademark usage |
| Geist and Geist Mono | Four local WOFF2 files | Recover exact upstream release and applicable license notices |

Do not infer license clearance from package names. Retain upstream notices and verify redistribution terms before release. Social platform marks do not imply affiliation. Do not introduce external scripts, chart engines or scroll interception without measured need and approval.

Security: existing Next configuration disables powered-by header and declares nosniff, referrer and permissions policies. CSP and framing policy require separate compatibility review of the theme bootstrap, JSON-LD, hosting headers and integrations. Existing security tests do not prove absence of vulnerabilities.

Performance: collect production build asset sizes and route-level browser timings; compare equivalent builds before changing dependencies. Lab measurements are not field Core Web Vitals. No dependency removal, vulnerability clearance or license certification is claimed by this register.

## OSS-10B verification on the Keystone candidate

The historical table above records the original review. The installed Web inventory
covers 191 package/version pairs from pnpm list at infinite depth, including
development and workspace dependencies. Preserve the CSV and collected package
notices with the reviewer artifacts. Manifest declarations alone cannot establish
redistribution clearance.

| Package | Installed | License and use |
| --- | --- | --- |
| @axe-core/playwright | 4.14.1 | MPL-2.0, unmodified browser test tooling |
| @next/bundle-analyzer | 16.2.10 | MIT, [Next license](https://github.com/vercel/next.js/blob/v16.2.10/license.md), opt-in build only |
| web-vitals | 6.2.3 | Apache-2.0, unmodified development instrumentation only |

The four Geist and Geist Mono files match the bundled Next 16.2.10 devtools fonts
byte for byte. The retained public/fonts/OFL.txt matches the [upstream OFL](https://github.com/vercel/geist-font/blob/main/OFL.txt)
ignoring line-end whitespace. This identifies the distribution, without assigning
a separate font release number.

All seven SVG paths and recorded Git blob IDs match Simple Icons 16.42.0
(e6811a76857ad0fbd2990117e58cc7039f1fe42a). See public/notices/simple-icons
for CC0 and the disclaimer. No individual license field was present for those
seven entries. Brand permissions and trademark review remain separate.

The pnpm audit snapshot includes 48 distinct advisory URLs on Web paths
(51 version findings, including five critical Next findings and one critical
Vite finding). No direct match for the three additions. Review applicability
and patch Next and Vite with their consumers before release. Keep development
servers isolated. Do not infer exploitability from a dependency path.

Shared ESLint 10.6.0 exceeds the declared peer ranges of eslint-plugin-import
2.32.0, eslint-plugin-react 7.37.5 and eslint-plugin-jsx-a11y 6.10.2.
The latest checked versions still stop at ESLint 9. Keep peer warnings visible
pending upstream support or coordinated shared tooling review.

## December 30, 2026 upstream security checkpoint

The [December 15 Next.js security release](https://nextjs.org/blog/december-2026-security-release)
identifies 16.5.2 as the patched active-LTS version. The candidate still pins
16.2.10 for Next and the bundle analyzer. Treat a compatible security upgrade,
real pnpm lockfile regeneration, refreshed advisory inventory and exact-head
regression evidence as release prerequisites. Do not assume that 16.5.2
resolves every advisory or that hosting mitigates every affected code path.
This is an upstream checkpoint, not a package upgrade or vulnerability clearance.

## Release hardening 023

The [disposition register](./web-advisory-dispositions.csv) supersedes the
vulnerable versions recorded above. Next and its analyzer now use 16.5.3
(MIT). PostCSS 8.5.35, Vitest 5.1.2 and Vite 8.4.6 are MIT licensed.
Vite is an explicit development pin for the existing Vitest peer. The shared
UI's existing Next peer range accepts the same 16.5.3 lock resolution.
Other applications retain their own framework pins. The lockfile is shared.

Three parent-specific pnpm overrides constrain only Babel 7.29.7 build
tooling to compatible Browserslist and semver versions. Remove those pins
once a regenerated lock resolves safe versions and the audit is repeated.

At review time the Web inventory contained 192 installed name/version pairs.
All 51 historical findings cleared their patched floors and no installed
pair matched an affected version in the fresh full audit. There were 84
workspace findings outside this graph, including eight critical and 44 high.
This snapshot cannot substitute for a fresh check before release.
