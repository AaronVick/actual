#!/usr/bin/env bash
# Shared paths and helpers for the Mac setup, backup, and restore scripts.

AARON_FINANCE_DATA="${AARON_FINANCE_DATA:-$HOME/Library/Application Support/AaronFinance}"
AARON_FINANCE_LOCAL_BACKUPS="${AARON_FINANCE_LOCAL_BACKUPS:-$HOME/Library/Application Support/AaronFinance-Backups}"
AARON_FINANCE_DRIVE_FOLDER="${AARON_FINANCE_DRIVE_FOLDER:-AaronFinance-Backups}"
AARON_FINANCE_RCLONE_REMOTE="${AARON_FINANCE_RCLONE_REMOTE:-aaron-tokens}"
AARON_FINANCE_SECRETS="${AARON_FINANCE_SECRETS:-$AARON_FINANCE_DATA/secrets}"
AARON_FINANCE_KEY="${AARON_FINANCE_KEY:-$AARON_FINANCE_SECRETS/backup.key}"
AARON_FINANCE_REPO="${AARON_FINANCE_REPO:-$HOME/actual}"

native_brew() {
  if [ -x /opt/homebrew/bin/brew ]; then
    printf '%s\n' /opt/homebrew/bin/brew
    return 0
  fi
  return 1
}

prefer_native_path() {
  if [ -d /opt/homebrew/bin ]; then
    PATH="/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"
    export PATH
  fi
}

key_mode() {
  local path="$1"
  if stat -f '%Lp' "$path" >/dev/null 2>&1; then
    stat -f '%Lp' "$path"
  else
    stat -c '%a' "$path"
  fi
}

ensure_backup_key() {
  mkdir -p "$AARON_FINANCE_SECRETS"
  chmod 700 "$AARON_FINANCE_SECRETS"
  if [ ! -f "$AARON_FINANCE_KEY" ]; then
    if command -v age-keygen >/dev/null 2>&1; then
      age-keygen -o "$AARON_FINANCE_KEY" >/dev/null
    else
      openssl rand -base64 48 >"$AARON_FINANCE_KEY"
    fi
  fi
  chmod 600 "$AARON_FINANCE_KEY"
}

encrypt_file() {
  local source="$1"
  local dest="$2"
  if grep -q 'AGE-SECRET-KEY' "$AARON_FINANCE_KEY" 2>/dev/null && command -v age >/dev/null 2>&1; then
    local recipient
    recipient="$(age-keygen -y "$AARON_FINANCE_KEY")"
    age -r "$recipient" -o "$dest" "$source"
  else
    openssl enc -aes-256-cbc -pbkdf2 -salt -in "$source" -out "$dest" -pass "file:$AARON_FINANCE_KEY"
  fi
}

decrypt_file() {
  local source="$1"
  local dest="$2"
  if grep -q 'AGE-SECRET-KEY' "$AARON_FINANCE_KEY" 2>/dev/null && command -v age >/dev/null 2>&1; then
    age -d -i "$AARON_FINANCE_KEY" -o "$dest" "$source"
  else
    openssl enc -d -aes-256-cbc -pbkdf2 -in "$source" -out "$dest" -pass "file:$AARON_FINANCE_KEY"
  fi
}

sqlite_ok() {
  local db="$1"
  local result
  result="$(sqlite3 "$db" 'PRAGMA integrity_check;')"
  [ "$result" = "ok" ]
}

drive_desktop_dir() {
  local candidate
  for candidate in "$HOME/Library/CloudStorage"/GoogleDrive-*/My\ Drive; do
    if [ -d "$candidate" ]; then
      printf '%s\n' "$candidate/$AARON_FINANCE_DRIVE_FOLDER"
      return 0
    fi
  done
  return 1
}
