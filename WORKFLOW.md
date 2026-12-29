# Budget frontend

## Architecture

The frontend renders financial views. Demo data supports isolated testing. The web artifact is packaged through the container build, separately from budget storage and supporting services.

- [src](src)
- [public](public)
- [test](test)
- [index.html](index.html)
- [Dockerfile](Dockerfile)

## Decision 001 · Verification boundary

Use synthetic fixtures to verify Hungarian UI and financial presentation. Preserve the service boundary and do not load live budget data during development checks.

## Developer checks

Run **Verify** in [Zed tasks](.zed/tasks.json) from this directory. The catalog is the command source. Review the [project constraints](AGENTS.md) before edits. Review changes and context through the Workflow tasks.
