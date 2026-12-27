#!/usr/bin/env bash
# Local snapshot, encrypt, and restore check. Does not contact Google Drive.
set -euo pipefail

ROOT="$(mktemp -d "${TMPDIR:-/tmp}/aaron-finance-test.XXXXXX")"
cleanup() {
  rm -rf "$ROOT"
}
trap cleanup EXIT

export AARON_FINANCE_DATA="$ROOT/data"
export AARON_FINANCE_LOCAL_BACKUPS="$ROOT/backups"
export AARON_FINANCE_SECRETS="$ROOT/data/secrets"
export AARON_FINANCE_KEY="$ROOT/data/secrets/backup.key"
export AARON_FINANCE_SKIP_UPLOAD=1
export AARON_FINANCE_ICLOUD=0

mkdir -p "$AARON_FINANCE_DATA/server-files" "$AARON_FINANCE_DATA/user-files"
sqlite3 "$AARON_FINANCE_DATA/server-files/account.sqlite" 'CREATE TABLE accounts (id TEXT); INSERT INTO accounts VALUES ("personal");'
sqlite3 "$AARON_FINANCE_DATA/user-files/group-personal.sqlite" 'CREATE TABLE messages (id TEXT); INSERT INTO messages VALUES ("m1");'
printf 'blob\n' >"$AARON_FINANCE_DATA/user-files/file-personal.blob"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OUTPUT="$("$SCRIPT_DIR/mac-backup.sh")"
printf '%s\n' "$OUTPUT"

if printf '%s\n' "$OUTPUT" | grep -qi 'AGE-SECRET-KEY'; then
  echo "Backup output printed the key." >&2
  exit 1
fi

MODE="$(stat -c '%a' "$AARON_FINANCE_KEY" 2>/dev/null || stat -f '%Lp' "$AARON_FINANCE_KEY")"
if [ "$MODE" != "600" ]; then
  echo "Backup key mode is $MODE, expected 600." >&2
  exit 1
fi

SNAPSHOT="$(find "$AARON_FINANCE_LOCAL_BACKUPS" -type f \( -name '*.age' -o -name '*.enc' \) | head -n 1)"
if [ -z "$SNAPSHOT" ]; then
  echo "No encrypted snapshot was written." >&2
  exit 1
fi

RESTORE_OUT="$("$SCRIPT_DIR/mac-restore.sh" "$SNAPSHOT")"
printf '%s\n' "$RESTORE_OUT"
if ! printf '%s\n' "$RESTORE_OUT" | grep -q 'Verified'; then
  echo "Restore did not verify the snapshot." >&2
  exit 1
fi

echo "Backup and restore test passed."
