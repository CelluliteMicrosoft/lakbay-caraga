#!/usr/bin/env bash
# Lakbay Caraga: compressed PostgreSQL backup with 14-day retention.
#
#   bash scripts/backup-db.sh                       # uses DATABASE_URL from the environment, else from ./.env
#   DATABASE_URL="<Render External Database URL>" bash scripts/backup-db.sh
#
# Output : backups/lakbay_caraga_YYYYMMDD_HHMMSS.sql.gz
# Options: BACKUP_DIR (default: backups)  RETENTION_DAYS (default: 14)  PGSSLMODE (auto)
# Needs  : pg_dump and gzip (pg_dump must be the same major version as the server, or newer).

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

# 1) Find the connection string: environment first, then .env
if [[ -z "${DATABASE_URL:-}" && -f .env ]]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -n1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')"
fi
if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set (export it or put it in .env)." >&2
  exit 1
fi
command -v pg_dump >/dev/null 2>&1 || { echo "ERROR: pg_dump not found. Install the PostgreSQL client tools." >&2; exit 1; }
command -v gzip    >/dev/null 2>&1 || { echo "ERROR: gzip not found." >&2; exit 1; }

# 2) libpq rejects Prisma-only URL parameters such as ?schema=public, so strip the query string
PG_URL="${DATABASE_URL%%\?*}"

# 3) Local databases may skip TLS; remote ones (Render) must use it
if [[ -z "${PGSSLMODE:-}" ]]; then
  case "$PG_URL" in
    *@localhost*|*@127.0.0.1*) export PGSSLMODE=prefer ;;
    *)                         export PGSSLMODE=require ;;
  esac
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date +%Y%m%d_%H%M%S)"
FILE="$BACKUP_DIR/lakbay_caraga_${STAMP}.sql.gz"
TMP="${FILE}.partial"
trap 'rm -f "$TMP"' EXIT

# 4) Dump, compress, verify, then publish atomically (a failed run never leaves a half-written backup)
echo "Backing up to $FILE ..."
pg_dump --no-owner --no-privileges "$PG_URL" | gzip -9 > "$TMP"
gzip -t "$TMP"
if [[ ! -s "$TMP" ]]; then echo "ERROR: backup is empty." >&2; exit 1; fi
mv "$TMP" "$FILE"
trap - EXIT

# 5) Prune backups older than RETENTION_DAYS
PRUNED="$(find "$BACKUP_DIR" -maxdepth 1 -name 'lakbay_caraga_*.sql.gz' -type f -mtime +"$RETENTION_DAYS" -print -delete | wc -l | tr -d ' ')"

SIZE="$(du -h "$FILE" | cut -f1)"
echo "Done: $FILE ($SIZE). Pruned $PRUNED backup(s) older than $RETENTION_DAYS days."
