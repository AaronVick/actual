#!/usr/bin/env bash
# Stop Aaron Finance launch agents. Data, secrets, and Drive backups stay unless --purge-data is passed.
set -euo pipefail

PURGE=0
for arg in "$@"; do
  case "$arg" in
    --purge-data) PURGE=1 ;;
    --dry-run)
      echo "DRY-RUN: unload launch agents and Tailscale Serve. Leave data in place."
      exit 0
      ;;
  esac
done

if [ "$(uname -s)" = "Darwin" ]; then
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual" >/dev/null 2>&1 || true
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual-mcp" >/dev/null 2>&1 || true
  launchctl bootout "gui/$(id -u)/com.aaronvick.actual-backup" >/dev/null 2>&1 || true
  rm -f "$HOME/Library/LaunchAgents/com.aaronvick.actual.plist"
  rm -f "$HOME/Library/LaunchAgents/com.aaronvick.actual-mcp.plist"
  rm -f "$HOME/Library/LaunchAgents/com.aaronvick.actual-backup.plist"
  if command -v tailscale >/dev/null 2>&1; then
    tailscale serve reset >/dev/null 2>&1 || true
  fi
fi

if [ "$PURGE" = "1" ]; then
  echo "Refusing to delete financial data automatically. Remove the data directory yourself if you intend to."
fi

echo "Launch agents stopped. Live data and encrypted backups were left in place."
