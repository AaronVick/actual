# Mac setup

This is the setup for Aaron's Apple M1 Mac. Live SQLite stays in `~/Library/Application Support/AaronFinance`. Nightly backups go to the Tokens Google Drive folder `AaronFinance-Backups`.

## Run it

```bash
git clone --branch cursor/household-finance-fork-e8b5 https://github.com/AaronVick/actual.git ~/actual
cd ~/actual
./scripts/mac-setup.sh --dry-run
./scripts/mac-setup.sh
```

Start with the dry run. It prints the plan and changes nothing.

## What the script expects on this Mac

- Apple M1, arm64, macOS 27.0.1
- Homebrew is currently at `/usr/local/bin/brew`. That is the Intel prefix, running under Rosetta.
- Node and git are under `/usr/local/bin`
- `/usr/bin/sqlite3` is present
- Docker is installed
- Tailscale and rclone are not installed

The script warns about the Rosetta Homebrew, leaves `/usr/local` alone, and installs native Homebrew at `/opt/homebrew` beside it. It then uses `/opt/homebrew/bin` for Node, rclone, and the other tools this app needs. Native Homebrew Node does not include yarn, so the script finds `corepack` on PATH or in `/opt/homebrew/bin`, `/usr/local/bin`, or `/opt/homebrew/opt/node@22/bin`, then runs `corepack enable --install-directory /opt/homebrew/bin` and stops before writing launch agents if yarn is still missing. It checks `file "$(which node)"` and `process.arch`, and it loads `better-sqlite3` with the same Node the services will use.

## Sign-in handoffs

The script does not sign in to Tailscale or Google for you.

1. Open Tailscale and sign in. Enable MagicDNS and HTTPS in the Tailscale admin console. Leave Funnel off.
2. Create your own Google Drive OAuth client for the Tokens Workspace, then run `rclone config`. Name the remote `aaron-tokens`.
3. Create two SimpleFIN app connections, one for Personal and one for AaronVick. A SimpleFIN app connection cannot be limited to certain institutions, and each token can see every account. Save each setup token to the secrets folder named in the script output. Re-run the script after those files exist. Claim stores each token on the matching budget and leaves an already claimed access key alone. The link script then attaches only that book's institutions: Personal gets NorthWestern Mutual, Regions Bank, E*Trade, Acorns, and Robinhood; AaronVick gets Mercury Bank now, and Fidelity Investments later. The Overview Connections page shows which institutions belong to the open book.

Sample tailnet rules are in [tailscale-acl.sample.hujson](tailscale-acl.sample.hujson). A later agent machine should join with a tagged ephemeral auth key that can reach only the MCP port.

## Backups and restore

`scripts/mac-backup.sh` snapshots each SQLite file with `sqlite3 .backup`, compresses the snapshot, encrypts it, keeps 7 days locally, and keeps 30 days in the Drive folder. The encryption key stays in the secrets folder at chmod 600.

```bash
./scripts/mac-restore.sh
./scripts/mac-restore.sh --apply
```

The first command pulls the latest Drive snapshot, decrypts it, and verifies every SQLite file. `--apply` replaces the live data directory after moving the previous one aside. Stop and start the launch agents around an applied restore if the script did not already stop them.

iCloud backup is off. Set `AARON_FINANCE_ICLOUD=1` only if you want an extra copy of the already encrypted snapshot.

## Uninstall

```bash
./scripts/mac-uninstall.sh
```

This stops the launch agents and Tailscale Serve. It leaves the budget files, secrets, and backups in place.
