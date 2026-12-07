# @neptlium/treasury

Organizational capital operations. [Sign-in](app/auth/sign-in/page.tsx), [onboarding](app/onboarding/page.tsx) and the [dashboard](app/dashboard/%5B%5B...section%5D%5D/page.tsx) form the authenticated journey. The app consumes Supabase Auth, the governed API and shared UI. Use the [.env example](.env.example) against isolated bindings. Server authorization owns membership and policy. Treat unavailable organization state as unknown and route failures through the API and identity runbooks. Treasury uses the shared theme provider, and the dashboard composes the shared `AppShell`, `Sidebar`, `CommandPalette` and `AccountMenu` from `@neptlium/ui` with Treasury-owned [navigation](app/dashboard/navigation.tsx) and [mobile chrome](app/dashboard/mobile-navigation.tsx).

## Develop and validate

From the monorepo root, run the workspace scripts in [package.json](package.json):

```sh
pnpm --filter @neptlium/treasury dev
pnpm --filter @neptlium/treasury lint
pnpm --filter @neptlium/treasury typecheck
pnpm --filter @neptlium/treasury test
pnpm --filter @neptlium/treasury build
```

See [deployment and rollback](../../docs/operations/DEPLOYMENT.md), [incident recovery](../../docs/operations/OPERATIONS.md), and the [design system](../../docs/experience/DESIGN_SYSTEM.md).
