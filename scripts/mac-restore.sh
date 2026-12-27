#!/usr/bin/env bash
# Pull an encrypted snapshot from Drive, decrypt it, and verify every SQLite file.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/mac-common.sh
source "$SCRIPT_DIR/mac-common.sh"

APPLY=0
REQUESTED=""
for arg in "$@"; do
  case "$arg" in
    --apply) APPLY=1 ;;
    --help)
      echo "Usage: scripts/mac-restore.sh [snapshot-name] [--apply]"
      exit 0
      ;;
    *) REQUESTED="$arg" ;;
  esac
done

if [ ! -f "$AARON_FINANCE_KEY" ]; then
  echo "Backup key is missing at $AARON_FINANCE_KEY" >&2
  exit 1
fi
if [ "$(key_mode "$AARON_FINANCE_KEY")" != "600" ]; then
  echo "Backup key must be chmod 600." >&2
  exit 1
fi

WORK="$(mktemp -d "${TMPDIR:-/tmp}/aaron-finance-restore.XXXXXX")"
cleanup() {
  rm -rf "$WORK"
}
trap cleanup EXIT

fetch_snapshot() {
  local dest_dir="$1"
  mkdir -p "$dest_dir"
  if [ -n "$REQUESTED" ] && [ -f "$REQUESTED" ]; then
    cp "$REQUESTED" "$dest_dir/"
    printf '%s\n' "$dest_dir/$(basename "$REQUESTED")"
    return 0
  fi

  local remote="$AARON_FINANCE_RCLONE_REMOTE"
  if command -v rclone >/dev/null 2>&1 && rclone listremotes 2>/dev/null | grep -qx "${remote}:"; then
    local latest
    if [ -n "$REQUESTED" ]; then
      latest="$REQUESTED"
    else
      latest="$(rclone lsf "${remote}:${AARON_FINANCE_DRIVE_FOLDER}" | grep '^aaron-finance-' | sort | tail -n 1)"
    fi
    if [ -z "$latest" ]; then
      echo "No snapshots in Drive folder $AARON_FINANCE_DRIVE_FOLDER" >&2
      exit 1
    fi
    rclone copy "${remote}:${AARON_FINANCE_DRIVE_FOLDER}/$latest" "$dest_dir"
    printf '%s\n' "$dest_dir/$latest"
    return 0
  fi

  local local_latest
  local_latest="$(find "$AARON_FINANCE_LOCAL_BACKUPS" -type f \( -name 'aaron-finance-*.tar.gz.age' -o -name 'aaron-finance-*.tar.gz.enc' \) | sort | tail -n 1)"
  if [ -z "$local_latest" ]; then
    echo "No Drive remote and no local snapshot to restore." >&2
    exit 1
  fi
  cp "$local_latest" "$dest_dir/"
  printf '%s\n' "$dest_dir/$(basename "$local_latest")"
}

ENCRYPTED="$(fetch_snapshot "$WORK/download")"
ARCHIVE="$WORK/snapshot.tar.gz"
decrypt_file "$ENCRYPTED" "$ARCHIVE"
mkdir -p "$WORK/restored"
tar -C "$WORK/restored" -xzf "$ARCHIVE"

FAILED=0
COUNT=0
while IFS= read -r -d '' db; do
  COUNT=$((COUNT + 1))
  if ! sqlite_ok "$db"; then
    echo "Integrity check failed: $db" >&2
    FAILED=1
  fi
done < <(find "$WORK/restored" -type f \( -name '*.sqlite' -o -name '*.sqlite3' \) -print0)

if [ "$COUNT" -eq 0 ]; then
  echo "Restored archive contains no SQLite files." >&2
  exit 1
fi
if [ "$FAILED" -ne 0 ]; then
  exit 1
fi

echo "Verified $COUNT SQLite files from $(basename "$ENCRYPTED")"

if [ "$APPLY" = "1" ]; then
  if [ "$(uname -s)" = "Darwin" ]; then
    launchctl bootout "gui/$(id -u)/com.aaronvick.actual" >/dev/null 2>&1 || true
    launchctl bootout "gui/$(id -u)/com.aaronvick.actual-mcp" >/dev/null 2>&1 || true
  fi
  ASIDE="$AARON_FINANCE_DATA.pre-restore-$(date +%Y%m%d-%H%M%S)"
  if [ -d "$AARON_FINANCE_DATA" ]; then
    mv "$AARON_FINANCE_DATA" "$ASIDE"
    echo "Moved the previous data directory aside."
  fi
  mkdir -p "$AARON_FINANCE_DATA"
  cp -a "$WORK/restored/." "$AARON_FINANCE_DATA/"
  if [ -d "$ASIDE/secrets" ]; then
    mkdir -p "$AARON_FINANCE_DATA/secrets"
    cp -a "$ASIDE/secrets/." "$AARON_FINANCE_DATA/secrets/"
    chmod 700 "$AARON_FINANCE_DATA/secrets"
  fi
  echo "Restored snapshot into $AARON_FINANCE_DATA"
else
  KEEP="$AARON_FINANCE_LOCAL_BACKUPS/restored-$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$KEEP"
  cp -a "$WORK/restored/." "$KEEP/"
  echo "Verified copy is at $KEEP. Re-run with --apply to replace the live data directory."
fi
