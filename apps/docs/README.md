# @neptlium/docs

Developer and integration documentation. [The home route](app/page.tsx) serves a single developer guide with local navigation and links to API capabilities and Status. The inspected page has no runtime credentials or search service. Its static capability labels require reconciliation with the repository capability registry and verified API behavior. The shell currently uses local CSS.

## Develop and validate

From the monorepo root, run the workspace scripts in [package.json](package.json):

```sh
pnpm --filter @neptlium/docs dev
pnpm --filter @neptlium/docs lint
pnpm --filter @neptlium/docs typecheck
pnpm --filter @neptlium/docs test
pnpm --filter @neptlium/docs build
```

See [deployment and rollback](../../docs/operations/DEPLOYMENT.md), [incident recovery](../../docs/operations/OPERATIONS.md), and the [design system](../../docs/experience/DESIGN_SYSTEM.md).
