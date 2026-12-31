# Development

Neptlium is a pnpm/Turborepo monorepo. The repository declares pnpm 11.9.0; CI uses Node.js 22 and 24 depending on the workflow; the unintended GitHub Pages starter `.github/workflows/nextjs.yml` uses Node.js 20 and is not part of the Neptlium toolchain.

## Setup

```sh
pnpm install --frozen-lockfile
```

## Repository commands

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Use workspace filters for focused work, for example `pnpm --filter @neptlium/web build`.

Start the affected workspace with `pnpm --filter @neptlium/<workspace> dev`. Build the API before its watch command because it runs compiled output. Use untracked local configuration and explicitly point UI/API clients at isolated endpoints. See [Environment](ENVIRONMENT.md) and [surfaces](../product/SURFACES.md) for names and boundaries.

For a focused change, run the workspace's lint, typecheck, test and build scripts plus applicable [CI](CI.md) contracts. For authentication and financial changes, cover negative ownership, tenant, role and policy paths. Database changes also require isolated SQL fixtures. Report the executed command, commit, environment and any missing dependency.

## Applications

| Path                                             | Authority                                      |
| ------------------------------------------------ | ---------------------------------------------- |
| [`apps/web`](../../apps/web/README.md)           | Public product and marketing experience        |
| [`apps/app`](../../apps/app/README.md)           | Individual Capital operating experience        |
| [`apps/treasury`](../../apps/treasury/README.md) | Organizational Treasury experience             |
| [`apps/pay`](../../apps/pay/README.md)           | Neptlium Pay payment and collection experience |
| [`apps/admin`](../../apps/admin/README.md)       | Internal operations and control plane          |
| [`apps/api`](../../apps/api/README.md)           | Server-side API and orchestration boundary     |
| [`apps/docs`](../../apps/docs/README.md)         | Developer/platform documentation application   |
| [`apps/status`](../../apps/status/README.md)     | Platform status experience                     |

Read root `AGENTS.md` and the nearest nested `AGENTS.md` before changing a subsystem. Each application's and shared package's ownership boundary, environment variable names, test and CI coverage, deployment target and release gates are in [application delivery contracts](APPLICATIONS.md).

## Financial safety

Local development and tests must not require live economic actions. Never use production provider credentials, service-role keys, signing keys, or wallet private keys as ordinary local configuration. Applied Supabase migrations are immutable history; do not rename or rewrite them for repository aesthetics.

## Workspace entry points

Use each workspace's `package.json` as the command contract. Web has separate `test:node` and `test:unit` entry points. Treasury, Pay, Docs and Status provide `dev`, `build`, `lint`, `typecheck` and `test` scripts under their `@neptlium/<workspace>` names. Their default development ports are 3004, 3005, 3006 and 3007 respectively.

For shared code, start with the package README and exports. [UI](../../packages/ui/README.md) owns shared runtime primitives. [Design-system compatibility](../../packages/design-system/README.md), [types](../../packages/types/README.md), [library utilities](../../packages/lib/README.md) and [configuration](../../packages/config/README.md) describe their own interfaces.

Use the [deployment architecture](../operations/DEPLOYMENT_ARCHITECTURE.md) to match surfaces to deployment boundaries and [operations](../operations/OPERATIONS.md) for incident recovery. Record the exact commit, deployment and targeted environment for release evidence.
