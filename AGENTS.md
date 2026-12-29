# Working on Mérleg

- Use Node 22, `npm ci`, `npm test` and `npm run build`. Keep UI copy in Hungarian.
- Use demo mode and synthetic fixtures for testing. A remembered browser session can connect to a real budget. Do not exercise write paths against live accounts during development.
- Preserve signed minor units, transfer pairing, split handling and the distinction between an unknown currency and a zero balance. Check that portfolio values replace mapped account balances.
- Check both runtime profiles with synthetic settings. Keep the public image generic. A stable GitHub release publishes an image. Production rollout is separate.
- Keep deployment configuration, server names, real identifiers, statement exports, browser profiles, generated assets and session data outside Git. Review the staged diff and run Gitleaks before publication.

## Editor tasks

Open Zed’s task picker and run `Verify` for the standard check. The command source is [.zed/tasks.json](.zed/tasks.json). Agents should inspect the selected task and run its command from this directory. Keep command changes in that file. Do not start deployment or hardware tasks as part of verification.

Other tasks include `Setup`, `Test`, `Build`, `Preview`.

See the [architecture and verification decision](WORKFLOW.md). Use the Workflow tasks in [.zed/tasks.json](.zed/tasks.json) to review context and changes.
