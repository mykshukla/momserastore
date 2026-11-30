#!/usr/bin/env bash
# Database backup (SRS 13). Usage:
#   pnpm db:backup                       # backs up DATABASE_URL (from .env or the environment)
#   BACKUP_DATABASE_URL=postgres://... pnpm db:backup ./backups
# Writes one compressed file: backups/momsera-YYYYMMDD-HHMMSS.dump (PostgreSQL custom format).
# Uses pg_dump if it is installed (version 17 or newer); otherwise runs it in the postgres:17 Docker image.
set -euo pipefail

if [ -f .env ] && [ -z "${DATABASE_URL:-}" ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi
URL="${BACKUP_DATABASE_URL:-${DATABASE_URL:-}}"
if [ -z "$URL" ]; then
  echo "Set DATABASE_URL or BACKUP_DATABASE_URL to the database to back up." >&2
  exit 1
fi

OUT_DIR="${1:-backups}"
mkdir -p "$OUT_DIR"
FILE="$OUT_DIR/momsera-$(date +%Y%m%d-%H%M%S).dump"

local_major() { pg_dump --version 2>/dev/null | sed -E 's/[^0-9]*([0-9]+).*/\1/'; }
if command -v pg_dump >/dev/null 2>&1 && [ "$(local_major)" -ge 17 ]; then
  pg_dump --format=custom --no-owner --no-privileges --dbname="$URL" --file="$FILE"
else
  # Inside Docker, "localhost" is the container itself: point at the host machine instead.
  DOCKER_URL="$(printf '%s' "$URL" | sed -E 's#@(localhost|127\.0\.0\.1)([:/])#@host.docker.internal\2#')"
  docker run --rm postgres:17-alpine pg_dump --format=custom --no-owner --no-privileges --dbname="$DOCKER_URL" > "$FILE"
fi

echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
echo "Keep it somewhere safe and private: it contains customer names and mobile numbers."
