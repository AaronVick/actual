#!/usr/bin/env bash
# Copy Actual data to a dated local folder. Set HOUSEHOLD_BACKUP_DIR to change the destination.
set -euo pipefail

SOURCE="${ACTUAL_DATA_DIR:-$HOME/.actual}"
DEST_ROOT="${HOUSEHOLD_BACKUP_DIR:-$HOME/ActualBackups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
DEST="$DEST_ROOT/$STAMP"

mkdir -p "$DEST"
if [ -d "$SOURCE" ]; then
  cp -a "$SOURCE/." "$DEST/"
  echo "Copied $SOURCE to $DEST"
else
  echo "No Actual data directory at $SOURCE" >&2
  exit 1
fi
