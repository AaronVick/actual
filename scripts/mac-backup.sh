#!/usr/bin/env bash
# Consistent SQLite snapshots, compressed and encrypted, kept locally and on Drive.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/mac-common.sh
source "$SCRIPT_DIR/mac-common.sh"

SKIP_UPLOAD="${AARON_FINANCE_SKIP_UPLOAD:-0}"
ICLOUD_BACKUP="${AARON_FINANCE_ICLOUD:-0}"
STAMP="$(date +%Y%m%d-%H%M%S)"
NAME="aaron-finance-$STAMP"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/aaron-finance-backup.XXXXXX")"
STAGE="$WORK/stage"
ARCHIVE="$WORK/$NAME.tar.gz"

cleanup() {
  rm -rf "$WORK"
}
trap cleanup EXIT

if [ ! -d "$AARON_FINANCE_DATA" ]; then
  echo "No data directory at $AARON_FINANCE_DATA" >&2
  exit 1
fi

ensure_backup_key
mkdir -p "$STAGE" "$AARON_FINANCE_LOCAL_BACKUPS"
chmod 700 "$AARON_FINANCE_LOCAL_BACKUPS"

snapshot_sqlite() {
  local source="$1"
  local dest="$2"
  mkdir -p "$(dirname "$dest")"
  sqlite3 "$source" ".backup '$dest'"
  if ! sqlite_ok "$dest"; then
    echo "Snapshot failed integrity check: $source" >&2
    exit 1
  fi
}

while IFS= read -r -d '' db; do
  relative="${db#"$AARON_FINANCE_DATA"/}"
  case "$relative" in
    secrets/*) continue ;;
  esac
  snapshot_sqlite "$db" "$STAGE/$relative"
done < <(find "$AARON_FINANCE_DATA" -type f \( -name '*.sqlite' -o -name '*.sqlite3' \) -print0)

while IFS= read -r -d '' file; do
  relative="${file#"$AARON_FINANCE_DATA"/}"
  case "$relative" in
    secrets/* | *.sqlite | *.sqlite3 | *.sqlite-wal | *.sqlite-shm | *.sqlite3-wal | *.sqlite3-shm)
      continue
      ;;
  esac
  mkdir -p "$STAGE/$(dirname "$relative")"
  cp "$file" "$STAGE/$relative"
done < <(find "$AARON_FINANCE_DATA" -type f -print0)

tar -C "$STAGE" -czf "$ARCHIVE" .

EXT="enc"
if grep -q 'AGE-SECRET-KEY' "$AARON_FINANCE_KEY" 2>/dev/null && command -v age >/dev/null 2>&1; then
  EXT="age"
fi
ENCRYPTED="$AARON_FINANCE_LOCAL_BACKUPS/$NAME.tar.gz.$EXT"
encrypt_file "$ARCHIVE" "$ENCRYPTED"
chmod 600 "$ENCRYPTED"

echo "Wrote local snapshot $ENCRYPTED"

find "$AARON_FINANCE_LOCAL_BACKUPS" -type f \( -name 'aaron-finance-*.tar.gz.age' -o -name 'aaron-finance-*.tar.gz.enc' \) -mtime +7 -delete

upload_with_rclone() {
  local remote="$AARON_FINANCE_RCLONE_REMOTE"
  if ! command -v rclone >/dev/null 2>&1; then
    return 1
  fi
  if ! rclone listremotes 2>/dev/null | grep -qx "${remote}:"; then
    return 1
  fi
  rclone mkdir "${remote}:${AARON_FINANCE_DRIVE_FOLDER}" >/dev/null
  rclone copy "$ENCRYPTED" "${remote}:${AARON_FINANCE_DRIVE_FOLDER}"
  rclone delete "${remote}:${AARON_FINANCE_DRIVE_FOLDER}" \
    --min-age 30d \
    --include 'aaron-finance-*.tar.gz.age' \
    --include 'aaron-finance-*.tar.gz.enc'
  echo "Uploaded snapshot to Google Drive folder $AARON_FINANCE_DRIVE_FOLDER"
}

if [ "$SKIP_UPLOAD" = "1" ]; then
  echo "Drive upload skipped."
elif upload_with_rclone; then
  :
else
  FALLBACK=""
  if FALLBACK="$(drive_desktop_dir)"; then
    mkdir -p "$FALLBACK"
    cp "$ENCRYPTED" "$FALLBACK/"
    echo "rclone remote is not ready. Copied the encrypted snapshot to the Google Drive for Desktop folder."
  else
    echo "rclone remote $AARON_FINANCE_RCLONE_REMOTE is not authorized yet. Local snapshot kept."
  fi
fi

if [ "$ICLOUD_BACKUP" = "1" ]; then
  ICLOUD_DIR="$HOME/Library/Mobile Documents/com~apple~CloudDocs/AaronFinance-Backups"
  mkdir -p "$ICLOUD_DIR"
  cp "$ENCRYPTED" "$ICLOUD_DIR/"
  echo "Copied the encrypted snapshot to iCloud Drive because AARON_FINANCE_ICLOUD=1."
fi
