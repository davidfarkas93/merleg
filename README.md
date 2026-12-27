# Mérleg

A Hungarian-language React frontend for self-hosted Actual Budget, with optional Wealthfolio integration. Review transactions, manage envelope budgets, link transfers and explore HUF spending and net worth.

## Try it locally

Use Node.js 22.12 or later on the Node 22 line.

```sh
npm ci
npm test
npm run dev
```

Open the loopback address printed by Vite. Choose **Megnézem mintaadatokkal** on the login screen for synthetic data. Use a separate browser profile when testing. The app can remember a session, keep local budget data and sync edits back to the selected Actual server.

## Configure a deployment

The default Actual URL is `http://127.0.0.1:5006`. For another server create an ignored `.env.local` at the project root and restart Vite. Example values below are fictitious.

```dotenv
VITE_ACTUAL_SERVER_URL=https://budget.example/actual-api
VITE_ACTUAL_WEB_URL=https://actual.example
VITE_ACCOUNT_MAP='{"huf":["bank","card"],"portfolios":{"investments":"portfolio"},"health":[],"family":[]}'
```

- The server URL is the API base used by the browser. The optional web URL opens the Actual UI.
- `huf` lists verified HUF account IDs. Unmapped accounts stay out of HUF reports and appear as unknown in net worth. Review any incomplete totals.
- `portfolios` maps Actual account IDs to Wealthfolio account IDs. Market value replaces the corresponding ledger balance in net worth. Missing quotations or snapshots leave an incomplete valuation.
- `health` optionally pairs a fund and receivable by ID, in that order. Include both HUF accounts in `huf`. `family` marks accounts for the household inclusion notice.
- `VITE_BUDGET_NOTICE` optionally takes a JSON object with `month` (YYYY-MM), `category` and `message`. This displays a contextual note for the matching budget.

All Vite settings become visible in the browser bundle. Never include credentials, tokens or passwords. Keep customized builds behind appropriate access controls. Use the clean defaults for public demos.

## Build and host

`npm run build` generates static assets in `dist/`. Use the same origin for the UI and portfolio proxy. The optional investments screen expects authenticated GET endpoints at `/portfolio/accounts`, `/portfolio/holdings` and `/portfolio/snapshots`. The latter two take `accountId`. Validate the Actual session on the server and restrict access to the intended portfolio before forwarding requests. Keep Wealthfolio credentials server-side. The frontend repository does not include server infrastructure.

Use `npm test` for offline Node tests. CI also builds the app and scans the repository for secrets and private identifiers.
