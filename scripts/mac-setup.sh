#!/usr/bin/env bash
# One-shot setup for Aaron's Apple Silicon Mac.
# Dry-run prints the plan and exits. A real run is idempotent.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
# shellcheck source=scripts/mac-common.sh
source "$SCRIPT_DIR/mac-common.sh"

DRY_RUN=0
LAN_ONLY=0
YARN_BIN=""
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --lan-only) LAN_ONLY=1 ;;
    --help)
      echo "Usage: scripts/mac-setup.sh [--dry-run] [--lan-only]"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

BRANCH="cursor/household-finance-fork-e8b5"
DATA_DIR="$AARON_FINANCE_DATA"
SECRETS_DIR="$AARON_FINANCE_SECRETS"
PASSWORD_FILE="$SECRETS_DIR/server-password"
MCP_CONFIG="$SECRETS_DIR/mcp-config.json"

say() {
  printf '%s\n' "$*"
}

warn() {
  printf 'WARNING: %s\n' "$*"
}

run() {
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: $*"
  else
    "$@"
  fi
}

print_plan() {
  say "Aaron Finance Mac setup"
  say "Target: Apple Silicon Mac. This machine was checked as Apple M1, macOS 27.0.1."
  say "Homebrew: if brew is /usr/local/bin/brew, that is the Intel prefix running under Rosetta."
  say "The script warns, leaves that Intel Homebrew in place, and installs native Homebrew at /opt/homebrew alongside it."
  say "Node and native modules must be arm64. Check with: file \"\$(which node)\""
  say "Already present on the Mac: /usr/bin/sqlite3, Docker, Node and git under /usr/local/bin."
  say "Not installed yet: Tailscale, rclone."
  say "Live SQLite stays in $DATA_DIR. Drive is never mounted over that folder."
  say "Backups: sqlite3 .backup snapshots, compressed, encrypted, key chmod 600 and never printed."
  say "Upload with rclone to Google Drive folder $AARON_FINANCE_DRIVE_FOLDER on the Tokens Workspace."
  say "rclone Google Drive authorization is an interactive handoff. Google Drive for Desktop is only a fallback for already-written snapshot files."
  say "Retention: 7 days local, 30 days on Drive. iCloud backup stays off unless AARON_FINANCE_ICLOUD=1."
  say "Restore: scripts/mac-restore.sh pulls from Drive, decrypts, and verifies."
  say "Network: bind Actual and MCP to 127.0.0.1. Tailscale Serve publishes HTTPS on the tailnet. Funnel stays off. No router port forwarding."
  say "Tailscale login is a handoff. This script does not sign in for you."
  say "Bank sync: SimpleFIN Bridge, with a separate setup token per budget file."
  say "A SimpleFIN app connection cannot be limited to certain institutions. Each token can see every account on that SimpleFIN login."
  say "After the tokens are stored, the link script attaches only that book's institutions."
  say "Personal: NorthWestern Mutual, Regions Bank, E*Trade, Acorns, Robinhood."
  say "AaronVick: Mercury Bank now. Fidelity Investments later."
  say "SimpleFIN tokens and the Mercury read-only token stay in $SECRETS_DIR with chmod 600."
  say "MCP writes stay off. MCP tokens are written to the local config and never printed."
  say "Repo: $AARON_FINANCE_REPO on branch $BRANCH."
}

node_report() {
  local node_bin="$1"
  say "node path: $node_bin"
  if command -v file >/dev/null 2>&1; then
    file "$node_bin" || true
  fi
  "$node_bin" -p "'node arch: ' + process.arch + ' version: ' + process.version"
}

check_arm64_node() {
  local node_bin
  node_bin="$(command -v node || true)"
  if [ -z "$node_bin" ]; then
    echo "Node is not on PATH." >&2
    exit 1
  fi
  node_report "$node_bin"
  local arch
  arch="$("$node_bin" -p 'process.arch')"
  if [ "$arch" != "arm64" ]; then
    echo "Node is $arch. Actual's native modules need arm64 Node from /opt/homebrew." >&2
    exit 1
  fi
  local file_out
  file_out="$(file "$node_bin")"
  case "$file_out" in
    *arm64*) ;;
    *x86_64*)
      echo "file reports an x86_64 Node binary. Install arm64 Node with native Homebrew." >&2
      exit 1
      ;;
  esac
}

check_native_modules() {
  local node_bin module
  node_bin="$(command -v node)"
  if ! (
    cd "$REPO_DIR"
    "$node_bin" -e "require('better-sqlite3')"
  ); then
    echo "better-sqlite3 failed to load under $node_bin ($("$node_bin" -p 'process.version'))." >&2
    exit 1
  fi
  module="$(
    cd "$REPO_DIR"
    "$node_bin" -e '
      const fs = require("fs");
      const path = require("path");
      const root = path.dirname(require.resolve("better-sqlite3/package.json"));
      const candidates = [
        path.join(root, "build", "Release", "better_sqlite3.node"),
        path.join(root, "prebuilds", process.platform + "-" + process.arch + ".node"),
      ];
      const found = candidates.find(item => fs.existsSync(item));
      if (found) process.stdout.write(found);
    '
  )"
  if [ -z "$module" ]; then
    say "better-sqlite3 loaded under $node_bin."
    return 0
  fi
  say "native module: $module"
  file "$module" || true
  case "$(file "$module")" in
    *arm64* | *aarch64*) ;;
    *)
      echo "better-sqlite3 is not an arm64 binary. Reinstall with arm64 Node." >&2
      exit 1
      ;;
  esac
}

find_corepack() {
  local candidate
  if command -v corepack >/dev/null 2>&1; then
    command -v corepack
    return 0
  fi
  for candidate in \
    /opt/homebrew/bin/corepack \
    /usr/local/bin/corepack \
    /opt/homebrew/opt/node@22/bin/corepack
  do
    if [ -x "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  return 1
}

ensure_yarn() {
  local shim_dir yarn_bin corepack_bin
  prefer_native_path
  if [ -d /opt/homebrew/bin ]; then
    shim_dir="/opt/homebrew/bin"
  else
    shim_dir="$(dirname "$(command -v node)")"
  fi
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: find corepack in PATH, /opt/homebrew/bin, /usr/local/bin, or /opt/homebrew/opt/node@22/bin"
    say "DRY-RUN: corepack enable --install-directory $shim_dir"
    say "DRY-RUN: fail before writing launch agents if yarn is missing"
    YARN_BIN="$shim_dir/yarn"
    return 0
  fi
  corepack_bin="$(find_corepack || true)"
  if [ -z "$corepack_bin" ]; then
    echo "corepack is missing. Looked in PATH, /opt/homebrew/bin, /usr/local/bin, and /opt/homebrew/opt/node@22/bin." >&2
    exit 1
  fi
  if ! "$corepack_bin" enable --install-directory "$shim_dir"; then
    echo "Could not install the yarn shim into $shim_dir." >&2
    exit 1
  fi
  hash -r
  yarn_bin=""
  if [ -x "$shim_dir/yarn" ]; then
    yarn_bin="$shim_dir/yarn"
  elif command -v yarn >/dev/null 2>&1; then
    yarn_bin="$(command -v yarn)"
  fi
  if [ -z "$yarn_bin" ] || [ ! -x "$yarn_bin" ]; then
    echo "yarn is missing after corepack enable. Launch agents cannot start without it." >&2
    exit 1
  fi
  YARN_BIN="$yarn_bin"
  say "yarn: $YARN_BIN ($("$YARN_BIN" --version))"
}

check_api_bundle() {
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: yarn build:api and confirm the bundle loads under Node"
    return 0
  fi
  if ! (
    cd "$REPO_DIR"
    node -e "require('@actual-app/api')"
  ); then
    echo "The Actual API bundle failed to load. Run yarn build:api from the repo root." >&2
    exit 1
  fi
}

install_native_homebrew() {
  if [ -x /opt/homebrew/bin/brew ]; then
    say "Native Homebrew is already at /opt/homebrew."
    return 0
  fi
  say "Installing native Homebrew at /opt/homebrew. The Intel Homebrew at /usr/local will be left unchanged."
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: install Homebrew into /opt/homebrew"
    return 0
  fi
  NONINTERACTIVE=1 /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
}

ensure_zprofile() {
  local profile="$HOME/.zprofile"
  local line
  line="eval \"\$(/opt/homebrew/bin/brew shellenv)\""
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: ensure $profile puts /opt/homebrew/bin first"
    return 0
  fi
  touch "$profile"
  if ! grep -Fq '/opt/homebrew/bin/brew shellenv' "$profile"; then
    printf '\n# Added by Aaron Finance setup. Intel Homebrew in /usr/local is left in place.\n%s\n' "$line" >>"$profile"
  fi
}

prepare_toolchain() {
  local machine
  machine="$(uname -m)"
  say "uname -m: $machine"
  if [ "$(uname -s)" != "Darwin" ] && [ "$DRY_RUN" != "1" ]; then
    echo "This setup script runs on the Mac." >&2
    exit 1
  fi
  if [ "$machine" != "arm64" ] && [ "$DRY_RUN" != "1" ]; then
    echo "This Mac should report arm64." >&2
    exit 1
  fi

  if [ -x /usr/local/bin/brew ]; then
    warn "Homebrew is at /usr/local/bin/brew. On Apple Silicon that is the Intel prefix, and it runs under Rosetta."
    warn "The existing Intel Homebrew, and the Node and git under /usr/local/bin, will be left in place."
    install_native_homebrew
  elif [ ! -x /opt/homebrew/bin/brew ]; then
    install_native_homebrew
  fi

  prefer_native_path
  ensure_zprofile

  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: brew install node git rclone age"
    say "DRY-RUN: brew install --cask tailscale"
    say "DRY-RUN: confirm sqlite3 at /usr/bin/sqlite3"
    say "DRY-RUN: file \"\$(which node)\" must report arm64"
    ensure_yarn
    return 0
  fi

  local brew_bin
  brew_bin="$(native_brew)"
  "$brew_bin" install node git rclone age
  if ! command -v tailscale >/dev/null 2>&1 && [ ! -d /Applications/Tailscale.app ]; then
    "$brew_bin" install --cask tailscale
  fi
  hash -r
  prefer_native_path
  check_arm64_node
  ensure_yarn
  if [ ! -x /usr/bin/sqlite3 ]; then
    echo "sqlite3 is required at /usr/bin/sqlite3." >&2
    exit 1
  fi
  if command -v docker >/dev/null 2>&1; then
    say "Docker is installed. The sync server will run from this repo, not from Docker."
  fi
}

sync_repo() {
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: clone or update https://github.com/AaronVick/actual.git into $AARON_FINANCE_REPO"
    say "DRY-RUN: checkout $BRANCH and keep upstream https://github.com/actualbudget/actual.git"
    say "DRY-RUN: yarn install && yarn build:browser && yarn workspace @actual-app/api run build"
    check_api_bundle
    return 0
  fi
  if [ "$REPO_DIR" != "$AARON_FINANCE_REPO" ] && [ ! -d "$AARON_FINANCE_REPO/.git" ]; then
    git clone --branch "$BRANCH" https://github.com/AaronVick/actual.git "$AARON_FINANCE_REPO"
  fi
  if [ -d "$AARON_FINANCE_REPO/.git" ]; then
    REPO_DIR="$AARON_FINANCE_REPO"
  fi
  git -C "$REPO_DIR" fetch origin "$BRANCH"
  git -C "$REPO_DIR" checkout "$BRANCH"
  git -C "$REPO_DIR" pull --ff-only origin "$BRANCH" || true
  if ! git -C "$REPO_DIR" remote get-url upstream >/dev/null 2>&1; then
    git -C "$REPO_DIR" remote add upstream https://github.com/actualbudget/actual.git
  fi
  (
    cd "$REPO_DIR"
    yarn install
    yarn build:browser
    yarn workspace @actual-app/api run build
  )
  check_native_modules
  check_api_bundle
}

write_secret() {
  local path="$1"
  local value="$2"
  if [ -f "$path" ]; then
    chmod 600 "$path"
    return 0
  fi
  umask 077
  printf '%s\n' "$value" >"$path"
  chmod 600 "$path"
}

prepare_data() {
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: create $DATA_DIR and $SECRETS_DIR"
    say "DRY-RUN: generate server password and MCP tokens into chmod 600 files, without printing them"
    say "DRY-RUN: write connections map for Personal and AaronVick"
    return 0
  fi
  mkdir -p "$DATA_DIR" "$DATA_DIR/mcp-cache" "$DATA_DIR/api-cache" "$SECRETS_DIR" "$AARON_FINANCE_LOCAL_BACKUPS"
  chmod 700 "$DATA_DIR" "$SECRETS_DIR"
  write_secret "$PASSWORD_FILE" "$(openssl rand -base64 24 | tr -d '\n')"
  if [ ! -f "$MCP_CONFIG" ]; then
    local read_token write_token password
    read_token="$(openssl rand -hex 24)"
    write_token="$(openssl rand -hex 24)"
    password="$(tr -d '\n' <"$PASSWORD_FILE")"
    umask 077
    cat >"$MCP_CONFIG" <<EOF
{
  "bind": "127.0.0.1",
  "port": 8765,
  "writesEnabled": false,
  "auditLog": "$DATA_DIR/mcp-audit.log",
  "sample": false,
  "serverURL": "http://127.0.0.1:5006",
  "password": "$password",
  "dataDir": "$DATA_DIR/mcp-cache",
  "tokens": [
    { "name": "read", "token": "$read_token", "readOnly": true },
    { "name": "write", "token": "$write_token", "readOnly": false }
  ],
  "entities": { "personal": "Personal", "aaronvick": "AaronVick" }
}
EOF
    chmod 600 "$MCP_CONFIG"
  else
    chmod 600 "$MCP_CONFIG"
  fi
  cp "$REPO_DIR/docs/connections-map.json" "$DATA_DIR/connections-map.json"
  ensure_backup_key
  say "Secrets are in $SECRETS_DIR. Open that folder locally to copy a token. This script does not print them."
}

write_plist() {
  local label="$1"
  local dest="$2"
  shift 2
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: write launch agent $label"
    return 0
  fi
  cat >"$dest" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>$label</string>
  <key>WorkingDirectory</key>
  <string>$REPO_DIR</string>
  <key>ProgramArguments</key>
  <array>
$(for item in "$@"; do printf '    <string>%s</string>\n' "$item"; done)
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    <key>ACTUAL_DATA_DIR</key>
    <string>$DATA_DIR</string>
    <key>ACTUAL_HOSTNAME</key>
    <string>127.0.0.1</string>
    <key>ACTUAL_PORT</key>
    <string>5006</string>
    <key>HOUSEHOLD_MCP_CONFIG</key>
    <string>$MCP_CONFIG</string>
    <key>HOUSEHOLD_MCP_TRANSPORT</key>
    <string>http</string>
    <key>HOUSEHOLD_MCP_SAMPLE</key>
    <string>0</string>
    <key>AARON_FINANCE_DATA</key>
    <string>$DATA_DIR</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$DATA_DIR/${label}.log</string>
  <key>StandardErrorPath</key>
  <string>$DATA_DIR/${label}.err</string>
</dict>
</plist>
EOF
}

start_services() {
  local agents="$HOME/Library/LaunchAgents"
  ensure_yarn
  if [ -z "$YARN_BIN" ] || { [ "$DRY_RUN" != "1" ] && [ ! -x "$YARN_BIN" ]; }; then
    echo "yarn is missing. Refusing to write launch agents." >&2
    exit 1
  fi
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: install launch agents for the server, MCP HTTP, and nightly backup"
    say "DRY-RUN: launch agents will call $YARN_BIN"
    say "DRY-RUN: bind both services to 127.0.0.1"
    return 0
  fi
  mkdir -p "$agents"
  write_plist "com.aaronvick.actual" "$agents/com.aaronvick.actual.plist" \
    "$YARN_BIN" start:server
  write_plist "com.aaronvick.actual-mcp" "$agents/com.aaronvick.actual-mcp.plist" \
    "$YARN_BIN" workspace @actual-app/household-mcp start "$MCP_CONFIG"
  cat >"$agents/com.aaronvick.actual-backup.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.aaronvick.actual-backup</string>
  <key>ProgramArguments</key>
  <array>
    <string>$REPO_DIR/scripts/mac-backup.sh</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/bin:/bin</string>
    <key>AARON_FINANCE_DATA</key>
    <string>$DATA_DIR</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>2</integer>
    <key>Minute</key>
    <integer>15</integer>
  </dict>
  <key>StandardOutPath</key>
  <string>$DATA_DIR/backup.log</string>
  <key>StandardErrorPath</key>
  <string>$DATA_DIR/backup.err</string>
</dict>
</plist>
EOF
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual" >/dev/null 2>&1 || true
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual-mcp" >/dev/null 2>&1 || true
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual-backup" >/dev/null 2>&1 || true
  launchctl bootstrap "gui/$(id -u)" "$agents/com.aaronvick.actual.plist"
  launchctl bootstrap "gui/$(id -u)" "$agents/com.aaronvick.actual-mcp.plist"
  launchctl bootstrap "gui/$(id -u)" "$agents/com.aaronvick.actual-backup.plist"
}

wait_for_server() {
  local attempt
  for attempt in $(seq 1 60); do
    : "$attempt"
    if curl -sf "http://127.0.0.1:5006/" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "Actual server did not start on 127.0.0.1:5006." >&2
  exit 1
}

bootstrap_and_budgets() {
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: create $DATA_DIR/api-cache before ensure-budgets"
    say "DRY-RUN: yarn workspace @actual-app/api run build before ensure-budgets"
    say "DRY-RUN: bootstrap the local server password if needed"
    say "DRY-RUN: create Personal and AaronVick budget files if missing"
    return 0
  fi
  wait_for_server
  mkdir -p "$DATA_DIR/api-cache"
  (
    cd "$REPO_DIR"
    yarn workspace @actual-app/api run build
  )
  check_api_bundle
  local password
  password="$(tr -d '\n' <"$PASSWORD_FILE")"
  curl -s -o /dev/null -X POST "http://127.0.0.1:5006/account/bootstrap" \
    -H 'content-type: application/json' \
    --data "$(PASSWORD="$password" python3 -c 'import json,os; print(json.dumps({"password": os.environ["PASSWORD"]}))')" || true
  (
    cd "$REPO_DIR"
    ACTUAL_SERVER_URL="http://127.0.0.1:5006" \
      ACTUAL_PASSWORD_FILE="$PASSWORD_FILE" \
      ACTUAL_API_DATA_DIR="$DATA_DIR/api-cache" \
      yarn workspace @actual-app/household-mcp exec tsx "$REPO_DIR/packages/household-mcp/scripts/ensure-budgets.mjs"
  )
}

handoff_simplefin() {
  say "SimpleFIN handoff:"
  say "1. Sign in at https://beta-bridge.simplefin.org/"
  say "2. Create one app connection named Personal. A SimpleFIN token can see every account on that login."
  say "3. Create a second app connection named AaronVick. That token can also see every account."
  say "4. Save each setup token to a chmod 600 file, without pasting it into chat or logs:"
  say "   $SECRETS_DIR/simplefin-personal.token"
  say "   $SECRETS_DIR/simplefin-aaronvick.token"
  say "5. Re-run this script. It stores each token on the matching budget, then links only that book's institutions."
  say "   Personal: NorthWestern Mutual, Regions Bank, E*Trade, Acorns, Robinhood."
  say "   AaronVick: Mercury Bank now, and Fidelity Investments when those accounts appear."
  say "Mercury fallback, if SimpleFIN data is unusable: create a Mercury Read Only token and save it to $SECRETS_DIR/mercury.token"
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: claim SimpleFIN tokens only when those files exist"
    say "DRY-RUN: link each book's matching SimpleFIN accounts after the tokens are stored"
    return 0
  fi
  if [ -f "$SECRETS_DIR/simplefin-personal.token" ] || [ -f "$SECRETS_DIR/simplefin-aaronvick.token" ]; then
    (
      cd "$REPO_DIR"
      ACTUAL_SERVER_URL="http://127.0.0.1:5006" \
        ACTUAL_PASSWORD_FILE="$PASSWORD_FILE" \
        ACTUAL_API_DATA_DIR="$DATA_DIR/api-cache" \
        AARON_FINANCE_SECRETS="$SECRETS_DIR" \
        yarn workspace @actual-app/household-mcp exec node "$REPO_DIR/packages/household-mcp/scripts/claim-simplefin.mjs"
    )
    mkdir -p "$DATA_DIR/api-cache"
    (
      cd "$REPO_DIR"
      ACTUAL_SERVER_URL="http://127.0.0.1:5006" \
        ACTUAL_PASSWORD_FILE="$PASSWORD_FILE" \
        ACTUAL_API_DATA_DIR="$DATA_DIR/api-cache" \
        AARON_FINANCE_DATA="$DATA_DIR" \
        AARON_FINANCE_SECRETS="$SECRETS_DIR" \
        CONNECTIONS_MAP="$DATA_DIR/connections-map.json" \
        yarn workspace @actual-app/household-mcp exec tsx "$REPO_DIR/packages/household-mcp/scripts/link-simplefin.mjs"
    )
  fi
  if [ -f "$SECRETS_DIR/mercury.token" ]; then
    chmod 600 "$SECRETS_DIR/mercury.token"
    (
      cd "$REPO_DIR"
      MERCURY_TOKEN_FILE="$SECRETS_DIR/mercury.token" \
        MERCURY_BALANCES_FILE="$DATA_DIR/mercury-aaronvick-balances.json" \
        ACTUAL_SERVER_URL="http://127.0.0.1:5006" \
        ACTUAL_PASSWORD_FILE="$PASSWORD_FILE" \
        ACTUAL_API_DATA_DIR="$DATA_DIR/api-cache" \
        yarn workspace @actual-app/household-mcp exec node "$REPO_DIR/packages/household-mcp/scripts/mercury-balances.mjs"
    ) || warn "Mercury balance read did not finish."
  fi
  if [ -f "$DATA_DIR/server-files/account.sqlite" ]; then
    chmod 600 "$DATA_DIR/server-files/account.sqlite"
  fi
}

handoff_tailscale() {
  say "Tailscale handoff:"
  say "Open the Tailscale app and sign in. This script will not sign in for you."
  say "In the Tailscale admin console, enable MagicDNS and HTTPS."
  say "Do not enable Funnel. Do not forward ports on the router."
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: after login, tailscale serve proxies 127.0.0.1:5006 and 127.0.0.1:8765 on the tailnet"
    say "DRY-RUN: sample ACL is docs/tailscale-acl.sample.hujson"
    return 0
  fi
  if [ "$LAN_ONLY" = "1" ]; then
    warn "LAN-only mode skips Tailscale Serve."
    return 0
  fi
  if ! command -v tailscale >/dev/null 2>&1; then
    warn "Tailscale CLI is not on PATH yet. Open Tailscale, sign in, then re-run this script."
    return 0
  fi
  if ! tailscale status >/dev/null 2>&1; then
    say "Tailscale is installed and not signed in. Sign in, then re-run this script."
    if command -v open >/dev/null 2>&1; then
      open -a Tailscale || true
    fi
    return 0
  fi
  tailscale serve --bg --https=443 "http://127.0.0.1:5006"
  tailscale serve --bg --https=8765 "http://127.0.0.1:8765"
  if tailscale funnel status 2>/dev/null | grep -qi 'funnel'; then
    warn "Check that Tailscale Funnel is off. This setup does not publish a public URL."
  fi
  say "Tailscale Serve is configured for the tailnet."
}

handoff_drive() {
  say "Google Drive handoff:"
  say "Create your own OAuth client for the Tokens Workspace. rclone's shared client id is rate-limited."
  say "See https://rclone.org/drive/#making-your-own-client-id"
  say "Then run: rclone config"
  say "Name the remote $AARON_FINANCE_RCLONE_REMOTE, choose Google Drive, paste that client id and secret, and sign in as the Tokens account."
  say "The nightly job uploads encrypted snapshots to the folder $AARON_FINANCE_DRIVE_FOLDER."
  say "Do not mount that Drive folder over $DATA_DIR."
  if [ "$DRY_RUN" = "1" ]; then
    say "DRY-RUN: rclone authorization stays interactive"
    return 0
  fi
  if command -v rclone >/dev/null 2>&1 && rclone listremotes 2>/dev/null | grep -qx "${AARON_FINANCE_RCLONE_REMOTE}:"; then
    say "rclone remote $AARON_FINANCE_RCLONE_REMOTE is already configured."
  elif [ -t 0 ] && command -v rclone >/dev/null 2>&1; then
    say "Starting rclone config. Finish the Google sign-in in the browser."
    rclone config
  else
    say "When you are at the Mac, run rclone config and re-run this script."
  fi
}

print_plan
prepare_toolchain
sync_repo
prepare_data
start_services
bootstrap_and_budgets
handoff_simplefin
handoff_tailscale
handoff_drive

say ""
say "Next steps"
say "Open http://127.0.0.1:5006 on the Mac."
if [ "$DRY_RUN" != "1" ] && command -v tailscale >/dev/null 2>&1; then
  say "After Tailscale sign-in, other devices use the Mac's MagicDNS HTTPS name."
fi
say "Sign in with the password stored in $PASSWORD_FILE. The password is not printed here."
say "Open Personal or AaronVick, then Overview."
say "Read an MCP token from $MCP_CONFIG locally when you configure Cursor or Claude Desktop."
say "Dry-run again any time with: $REPO_DIR/scripts/mac-setup.sh --dry-run"
