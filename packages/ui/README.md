# @neptlium/ui

Shared React components and application-shell primitives for Neptlium.

The package contains accessible controls, cards, navigation, layout primitives, theme tokens, and motion standards used by the authenticated platform and internal console.

```sh
pnpm --filter @neptlium/ui typecheck
pnpm --filter @neptlium/ui lint
pnpm --filter @neptlium/ui build
```

Import components from `@neptlium/ui` and global tokens from `@neptlium/ui/styles/tokens.css`.

## Storybook

Stories for the shell and core components live in `stories/`. Storybook (React + Vite) loads the canonical `tokens.css`, `brand.css` and `nts.css` through Tailwind 4 and renders every story inside the `nxs-capital` scope.

```sh
pnpm --filter @neptlium/ui storybook        # dev server on http://localhost:6006
pnpm --filter @neptlium/ui build-storybook  # static build in storybook-static/
```

- The **Theme** toolbar switches Dark (default) and Light by setting `data-theme` on `<html>`, as the shared `ThemeProvider` does.
- `next/link` and `next/navigation` are aliased to inert stand-ins in `.storybook/mocks/`. Navigation is recorded in the Actions panel. Set `parameters.pathname` on a story to drive active navigation state.
- Story data are fixtures. Keep unknown figures unavailable rather than zero and never present a planned capability as live.
- `.github/workflows/chromatic.yml` builds Storybook on changes to this package and publishes it to Chromatic only when the `CHROMATIC_PROJECT_TOKEN` secret is configured. Chromatic captures every story in Dark and Light, and shell stories at 390 and 1440 widths.
