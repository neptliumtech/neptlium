# @neptlium/status

Public operational communications. [The home route](app/page.tsx) lists services while reporting status data unavailable. The page has no configured public status data source in the inspected implementation. Preserve that fallback during outages and route incident response through Operations. The shell currently uses local CSS.

## Develop and validate

From the monorepo root, run the workspace scripts in [package.json](package.json):

```sh
pnpm --filter @neptlium/status dev
pnpm --filter @neptlium/status lint
pnpm --filter @neptlium/status typecheck
pnpm --filter @neptlium/status test
pnpm --filter @neptlium/status build
```

See [deployment and rollback](../../docs/operations/DEPLOYMENT.md), [incident recovery](../../docs/operations/OPERATIONS.md), and the [design system](../../docs/experience/DESIGN_SYSTEM.md).
