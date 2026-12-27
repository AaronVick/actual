# Fork notes

This repository is Aaron's fork of [Actual Budget](https://github.com/actualbudget/actual). It keeps Actual's accounts, register, budgets, schedules, rules, tags, reports, CSV/OFX/QFX import, and PWA, and adds household pages for two separate books: **Personal** and **AaronVick**.

Sample data only. Do not load real finances into a shared or cloud environment until you choose to.

## What stayed upstream

- Budget files, sync server, and the existing Actual screens
- Light, dark, and midnight themes
- Command palette for Actual's own pages
- Installable PWA

## What this fork adds

Household pages live at `/household`. Logic is in `packages/household`. The MCP server is `packages/household-mcp`.

- Dashboard, calendar, subscriptions, investments, debt payoff, cash forecast, what-if
- Goals and sinking funds, search, receipts, learned category rules, CSV import with duplicate checks
- AaronVick profit and loss, cash flow, tax-deductible report, accountant CSV, owner transfers
- Read-only combined net worth
- Encrypted backup download

## Where the fork diverges

These edits touch Actual itself. Keep them small when merging upstream.

- `packages/desktop-client/src/components/FinancesApp.tsx`: routes for `/household`
- `packages/desktop-client/src/components/sidebar/sidebarMenu.ts` and related tests: a Household sidebar item
- `packages/desktop-client/src/components/mobile/MobileNavTabs.tsx`: a Household tab, and a third nav row so the phone layout can reach it
- `packages/loot-core/src/types/prefs.ts` and `useFeatureFlag.ts`: `householdEnabled`, on by default
- `packages/desktop-client/src/components/settings/Experimental.tsx`: toggle for that flag
- Root and desktop-client `tsconfig` / `package.json`: workspace dependency on `@actual-app/household`
- `yarn.lock`: MCP SDK and the new workspaces

Household screens use Actual theme tokens (`pageBackground`, `cardBackground`, `pageText`) so light and dark stay in sync. They do not restyle the budget table or the register.

The Personal / AaronVick switcher is inside the household pages. It does not replace Actual's budget-file picker. Create two Actual files named Personal and AaronVick when you leave sample data.

## Sync with upstream

```bash
./scripts/sync-upstream.sh
yarn install
yarn test
```

The script adds the `upstream` remote if it is missing, fetches `actualbudget/actual`, and merges `master`.

## Mac on the home network

Phase 1 is one Mac on the LAN. Do not expose the server to the public internet.

1. Install Node 22 or newer, then `yarn install` in this repo.
2. Start the sync server on the LAN. Actual's default hostname listens on all interfaces. Prefer the Mac's LAN address:

```bash
ACTUAL_HOSTNAME=192.168.1.20 yarn start:server
```

Replace the address with the Mac's LAN IP. From another device on the same Wi-Fi, open `http://192.168.1.20:5006`.

3. For the browser app during development: `yarn start`, then open the printed URL, choose the server, and open a budget. Household pages are under **Household** in the sidebar.
4. PWA install needs a secure context. `localhost` is fine on the Mac. Other devices on the LAN need HTTPS. Actual can serve HTTPS when `ACTUAL_HTTPS_KEY` and `ACTUAL_HTTPS_CERT` point at a certificate the devices trust. A local certificate authority is enough for a home network.
5. Auto-start: copy `scripts/com.aaronvick.actual.plist` to `~/Library/LaunchAgents/`, edit the paths and `ACTUAL_HOSTNAME`, then `launchctl load ~/Library/LaunchAgents/com.aaronvick.actual.plist`.
6. Backups: `./scripts/household-backup.sh` copies the Actual data directory. Schedule it with launchd or cron. Household pages can also download an encrypted backup of the open sample book.

Docker is fine for the sync server. Use the upstream Actual image or `yarn start:server`, publish port 5006 only on the LAN, and keep a volume for the data directory.

Cloud hosting is a later step. This fork does not deploy it.

## MCP

See [docs/MCP.md](docs/MCP.md). The server uses `@actual-app/api`, keeps Personal and AaronVick separate, and leaves writes off until the config enables them.
