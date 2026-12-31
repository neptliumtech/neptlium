# Contributing

Start with `README.md`, root `AGENTS.md`, and `docs/README.md`. Read the nearest nested `AGENTS.md` before changing an application.

Use a focused branch and one coherent change. Preserve financial, provider, database, authentication, and design authorities. Do not create a second package, design system, provider abstraction, or document authority to avoid understanding the existing one.

Before opening a pull request, run the applicable repository commands from `docs/engineering/DEVELOPMENT.md`. Report checks as PASS, FAIL, BLOCKED, or NOT RUN; do not infer success from source inspection.

Normal development changes should reach `main` through a pull request. Do not force-push shared branches, rewrite applied migrations, commit secrets, or mix unrelated cleanup into a feature or fix.

## Review and release acceptance

- Record the current base and exact candidate head, source scope, actual commands/results, unresolved evidence, and affected application or package in the PR. Use [CI](docs/engineering/CI.md) and [GitHub governance](docs/engineering/GITHUB_GOVERNANCE.md); historical test or approval evidence does not transfer to a changed head or base.
- Keep a pull request open until applicable checks, independent technical review and eligible human review are complete. Technical review, GitHub approval, and explicit merge authorization are distinct; production deployment, database application and provider activation require separate authorization.
- Do not touch files solely to change their Git timestamps. Preserve unchanged files, generated lockfiles unless dependencies change, archived evidence and applied migration history. For maintenance, record what was actually inspected and why each change was needed.
