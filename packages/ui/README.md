# @neptlium/ui

Canonical implementation of the Sovereign NXN Global Design System. The [design specification](../../docs/experience/DESIGN_SYSTEM.md) governs usage across the Neptlium product family.

The package owns NXN assets and geometry, Geist declarations, appearance, semantic tokens and accessible interaction primitives. Application code composes these primitives around its own routes and workflows. The compatibility utilities in `@neptlium/design-system` consume these roles. Interface icons use Lucide and require an accessible name when they are the only visible control content.

```sh
pnpm --filter @neptlium/ui typecheck
pnpm --filter @neptlium/ui lint
pnpm --filter @neptlium/ui build
```

Import components from `@neptlium/ui` and global tokens from `@neptlium/ui/styles/tokens.css`.
