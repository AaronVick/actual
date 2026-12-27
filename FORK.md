# Fork notes

This repository is Aaron's fork of [Actual Budget](https://github.com/actualbudget/actual). It keeps Actual's accounts, register, budgets, schedules, rules, tags, reports, CSV/OFX/QFX import, bank sync, and PWA, and adds Overview pages for two separate books: **Personal** and **AaronVick**.

## What stayed upstream

- Budget files, sync server, and the existing Actual screens
- SimpleFIN Bridge bank sync
- Light, dark, and midnight themes
- Command palette for Actual's own pages
- Installable PWA

## What this fork adds

Overview pages live at `/overview`. Old `/household` links redirect there. Logic is in `packages/household`. The MCP server is `packages/household-mcp`.

- Dashboard, calendar, subscriptions, investments, debt payoff, cash forecast, what-if
- Goals and sinking funds, search, receipts, learned category rules, CSV import with duplicate checks
- AaronVick profit and loss, cash flow, tax-deductible report, accountant CSV, owner transfers
- Read-only combined net worth
- Encrypted backup download
- Live books from the open Personal and AaronVick files, with sample data behind the Demo data button

## Where the fork diverges

These edits touch Actual itself. Keep them small when merging upstream.

- `packages/desktop-client/src/components/FinancesApp.tsx`: routes for `/overview`, plus redirects from `/household`
- `packages/desktop-client/src/components/sidebar/sidebarMenu.ts` and related tests: the sidebar item opens `/overview`
- `packages/desktop-client/src/components/mobile/MobileNavTabs.tsx`: an Overview tab
- `packages/loot-core/src/types/prefs.ts` and `useFeatureFlag.ts`: `householdEnabled`, on by default
- `packages/desktop-client/src/components/settings/Experimental.tsx`: toggle for that flag
- Root and desktop-client `tsconfig` / `package.json`: workspace dependency on `@actual-app/household`
- `yarn.lock`: MCP SDK and the new workspaces

Overview screens use Actual theme tokens so light and dark stay in sync. They do not restyle the budget table or the register.

The Personal / AaronVick switcher opens the Actual file with that name when the file exists.

## Sync with upstream

```bash
./scripts/sync-upstream.sh
yarn install
yarn test
```

The script adds the `upstream` remote if it is missing, fetches `actualbudget/actual`, and merges `master`.

## Mac, Tailscale, and backups

Mac setup is in [docs/MAC.md](docs/MAC.md). Account connections are in [docs/CONNECTIONS.md](docs/CONNECTIONS.md).

Live SQLite stays on the Mac. Nightly backups are encrypted snapshots uploaded with rclone to the Tokens Google Drive folder `AaronFinance-Backups`. The services bind to localhost. Tailscale Serve publishes them on the tailnet with HTTPS. Nothing is published to the public internet.

## MCP

See [docs/MCP.md](docs/MCP.md). The server uses `@actual-app/api`, keeps Personal and AaronVick separate, and leaves writes off until the config enables them. Balances and transactions are read-only tools.
