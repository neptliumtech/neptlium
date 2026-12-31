# Public website release hardening 023

Baseline [577c7fd7](https://github.com/neptliumtech/neptlium/commit/577c7fd7c2360812ba970cf2159d0310c7677cbb) on PR 349.
Trusted main was 6303c34e43a21a65f0ed9375b64dddf3b657ab42.

## Evidence workflow

[Run 52884867777](https://github.com/neptliumtech/neptlium/actions/runs/52884867777)
has zero jobs and zero check runs in suite 143036675398. The run page
annotation explicitly says GitHub restricts pull_request_target on public
repositories by default and requires an Actions policy to allow the trigger.
This is a pre-dispatch policy refusal. The Python reporter never ran.

The public repository's active workflow 451849850 matches trusted main.
Of 50 recent runs inspected, ten pull_request_target events failed at
startup and forty workflow_run events succeeded. [Run 52885096485](https://github.com/neptliumtech/neptlium/actions/runs/52885096485)
ran artemy-pr-evidence-advisory on ubuntu-24.04 from that main revision.
This confirms the workflow and runner function for the allowed trigger.
The integration received HTTP 403 on repository and organization Actions
permissions, default token policy and runner inventory. The precise policy
owner and account-wide restrictions remain unverified.

Keep the read-only reporter, pinned checkout, trusted main and human approval
requirements intact. Only an authorized administrator should decide whether
to allow this trigger following a security review. A successful workflow_run
does not establish independent acceptance of a pull request.

## Dependency review

Use the [disposition register](./web-advisory-dispositions.csv) alongside
the lockfile. Match pnpm audit JSON findings by apps__web paths and advisory
URL. Compare with pnpm --filter @neptlium/web list --depth Infinity --json.
The register omits local paths, private metadata and detailed attack material.
A patched version addresses the dependency finding. It makes no statement
about historical exploitation or the security of other workspace projects.

The website imports next/og for metadata and Next Image for artwork. Treat
server rendering and native image dependencies as production concerns even
where individual routes prerender. CSS and browser-target parsers process
build inputs. Vitest, its mocker and Vite are developer tooling. Keep dev
servers isolated even after upgrades.

## Measurement protocol

Build with pnpm analyze in apps/web, start the production server on
127.0.0.1 port 3188 and run node scripts/profile-home.mjs. Use the same
Chromium installation for both revisions. Each of three fresh contexts
per width disables cache, emulates 40 ms latency and 10 Mbps download,
and samples after load and a 2.5 s settling window. No CPU throttling.
Transfer totals include the document and observed resources. Header readiness
is the first animation frame when React has associated an onClick handler
with a header button. This diagnostic uses React internals and may need
updating with React. It cannot establish full hydration or interaction latency.
Keep measurements local. Treat differences as lab observations on shared CPU.

### Production results

The initial 577c7fd7 traces attributed mobile LCP to the existing eager
architecture image and desktop LCP to the CSS depth layer. The first
candidate timing overlapped typechecking. For a separate idle comparison
we warmed each production server and used the preserved pre-OSS-10B
16.2.10 production build as the reference. Its homepage script byte counts
match 577c7fd7. The candidate includes the 45046872 reviewer changes.
The table reports medians of three cold browser contexts per width.

| Metric | 390 reference | 390 candidate | 1440 reference | 1440 candidate |
| --- | ---: | ---: | ---: | ---: |
| LCP ms | 1392 | 1420 | 1988 | 2180 |
| Header listener ms | 1816 | 2052 | 2414 | 2352 |
| LCP request start ms | 118 | 131 | 388 | 93 |
| LCP response end ms | 292 | 266 | 811 | 616 |
| Total transfer bytes | 470419 | 400986 | 569996 | 499683 |
| Script transfer bytes | 250372 | 182380 | 252106 | 184117 |

Desktop used digital-infrastructure-1280.webp (89,882 transfer bytes).
The media-scoped preload moved its discovery earlier. Two mobile candidate
samples painted home-architecture-640.webp (13,486 bytes) and one painted
the smaller depth layer. The existing picture and fetch priority remain.
Paint timing and mobile listener readiness require further investigation.
The observed transfer savings do not establish an LCP improvement.

The Web-only Next package import optimization narrows the shared UI barrel.
The earlier analyzer attributed 124,229 client bytes to Framer Motion and
66,183 to Radix Select. Neither appeared in the new client report. Framework
and import changes were measured together. The largest client chunk fell
from 478,548 to 281,451 parsed bytes. Summing gzip level 9 per emitted file
gave 280,612 to 212,870 bytes for homepage script sources and 437,647 to
370,421 for all static JavaScript. These totals differ from network transfer.
Recheck the experimental import optimization when upgrading Next.

## Published implementation evidence

[ff2f37c4fc082ff7f18d7f0761f35c40381260e5](https://github.com/neptliumtech/neptlium/commit/ff2f37c4fc082ff7f18d7f0761f35c40381260e5)
passed frozen installation, Web typecheck, lint, 142 Node tests, 29 Vitest
tests and a production build. [Browser QA](https://github.com/neptliumtech/neptlium/actions/runs/52891007638)
reported 3,182 passes, 42 skips and no failures including 752 successful
accessibility cases. [CodeQL](https://github.com/neptliumtech/neptlium/actions/runs/52891007681)
passed. [Artemy](https://github.com/neptliumtech/neptlium/actions/runs/52891004923)
repeated the public event restriction.

[Semantic QA](https://github.com/neptliumtech/neptlium/actions/runs/52891007653)
failed installing the canonical base offline because the candidate cache
lacked csstype 3.2.3. Fetching the base lockfile before its frozen offline
install passed locally against a separate archive of trusted main. The
workflow keeps the same comparison, permissions and assertions. Check the
subsequent head's run independently before acceptance.
