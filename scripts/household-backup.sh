#!/usr/bin/env bash
# Nightly backups now go through the encrypted Drive snapshot script.
set -euo pipefail
exec "$(cd "$(dirname "$0")" && pwd)/mac-backup.sh" "$@"
