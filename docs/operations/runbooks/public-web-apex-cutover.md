# Public Web apex cutover

The candidate publishes `https://neptlium.com` in page canonicals, Open Graph URLs, the sitemap and robots directives. The hostname redirect belongs to the existing Vercel Web project. The intended production settings below are staged for owner approval.

| Vercel Web domain | Observed December 21, 2026 | Proposed final setting |
| --- | --- | --- |
| `neptlium.com` | 308 to `https://www.neptlium.com` | Serve the approved Web Production deployment |
| `www.neptlium.com` | Serves Web Production | 308 to `https://neptlium.com`, preserving path and query |

Project `neptlium-web` (`prj_isOU9yVNCcubt6N8pwOF14TVMDir`) is on team `neptliumtech`. Vercel reported both hostname bindings on the project; externally verify HTTPS, redirects and HSTS again before any authorized cutover. Vercel identified Web production as deployment `dpl_AqEdD72aaYYT45utdKKLWVBXVGE2`, Git SHA `ef560ffa78b87972963999472ede9a9924aca71e`, immutable origin `https://neptlium-rmf45tnd4-neptliumforge.vercel.app`. Record the actual served deployment and both domain records again immediately before the cutover. Preserve the verified DNS and TLS configuration for both names.

## Approval and sequence

1. Obtain the owner's explicit authorization for the exact Web deployment and domain changes after Blacksmith, NEA, legal and availability clearance. Keep the protected Preview and its Git metadata in the release record. Confirm a Vercel operator can repoint the domains and restore both previous states.
2. With `www` still serving, remove the apex redirect and attach the apex to Web Production. Verify HTTPS and the approved build before redirecting `www`. Applying the www redirect first creates a loop with the current apex rule.
3. Set `www` to redirect to the apex. Use a temporary 307 for the first external smoke if the change window allows, then move to 308 after verification. Retain the hostname on the same project so HTTPS remains valid.
4. From an external session, verify the apex serves and `www` converges in one host redirect for `/`, `/capital?ref=cutover`, `/robots.txt`, `/sitemap.xml` and a static asset. Verify route-specific redirects separately. Check intentional noindex pages stay excluded, indexable pages have apex canonicals, and social images resolve without authentication. Confirm the previous canonical product aliases still resolve.
5. Check the appearance preference when moving from both Web hostnames to `app.neptlium.com`. Web and Wealth share only the secure, non-sensitive appearance cookie on `.neptlium.com`. Sign-in, registration, recovery, Supabase callbacks and session cookies stay on the App origin. Confirm Capital links use `app.neptlium.com`, Treasury uses `treasury.neptlium.com`, and no new cross-host auth or cookie scope is introduced. Verify authentication callbacks with an approved nonproduction identity before cutover.

## Rollback

First remove the www-to-apex redirect and restore `www` as the serving hostname. Restore the recorded Production deployment if the candidate itself must be rolled back. Once `www` serves over HTTPS, restore apex-to-www. Exercise the restored IPv4 and IPv6 paths where present, including deep links and query strings. A previously cached permanent redirect can outlive the configuration change. Leave the apex serving until cached www redirects have drained if restoring apex-to-www would form a client-side loop. Keep a timestamped record of both domain changes and the restored deployment.
