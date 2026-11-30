#!/usr/bin/env bash
# Restore a backup made by scripts/backup.sh (SRS 13). Usage:
#   pnpm db:restore backups/momsera-20261130-101500.dump postgres://user:pass@host:port/dbname
# The target database is REPLACED by the backup: every table in the backup is dropped and
# recreated. You must type the database name to confirm. All of it runs in one transaction, so a
# failed restore changes nothing.
set -euo pipefail

FILE="${1:-}"
TARGET="${2:-}"
if [ -z "$FILE" ] || [ -z "$TARGET" ]; then
  echo "Usage: pnpm db:restore <backup-file> <target-database-url>" >&2
  exit 1
fi
if [ ! -f "$FILE" ]; then
  echo "No such backup file: $FILE" >&2
  exit 1
fi

NAME="$(printf '%s' "$TARGET" | sed -E 's#.*/([^/?]+)(\?.*)?$#\1#')"
if [ "${RESTORE_CONFIRM:-}" != "$NAME" ]; then
  printf 'This replaces the data in database "%s" with %s.\nType the database name to continue: ' "$NAME" "$FILE"
  read -r ANSWER
  if [ "$ANSWER" != "$NAME" ]; then
    echo "Cancelled. Nothing was changed."
    exit 1
  fi
fi

ARGS="--clean --if-exists --no-owner --no-privileges --single-transaction --exit-on-error"
local_major() { pg_restore --version 2>/dev/null | sed -E 's/[^0-9]*([0-9]+).*/\1/'; }
if command -v pg_restore >/dev/null 2>&1 && [ "$(local_major)" -ge 17 ]; then
  # shellcheck disable=SC2086
  pg_restore $ARGS --dbname="$TARGET" "$FILE"
else
  DOCKER_URL="$(printf '%s' "$TARGET" | sed -E 's#@(localhost|127\.0\.0\.1)([:/])#@host.docker.internal\2#')"
  # shellcheck disable=SC2086
  docker run --rm -i postgres:17-alpine pg_restore $ARGS --dbname="$DOCKER_URL" < "$FILE"
fi

echo "Restored $FILE into \"$NAME\"."
