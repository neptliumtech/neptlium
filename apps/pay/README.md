# @neptlium/pay

Public payment presentation. [The intent route](app/i/%5BpublicToken%5D/page.tsx) checks token shape and renders unavailable execution. The current page makes no settlement or payment request. Use the [.env example](.env.example) for documented deployment inputs and inspect the route before claiming any integration. For failed or unavailable payment links, preserve unknown amounts and state. The shell currently uses local CSS.

## Develop and validate

From the monorepo root, run the workspace scripts in [package.json](package.json):

```sh
pnpm --filter @neptlium/pay dev
pnpm --filter @neptlium/pay lint
pnpm --filter @neptlium/pay typecheck
pnpm --filter @neptlium/pay test
pnpm --filter @neptlium/pay build
```

See [deployment and rollback](../../docs/operations/DEPLOYMENT.md), [incident recovery](../../docs/operations/OPERATIONS.md), and the [design system](../../docs/experience/DESIGN_SYSTEM.md).
