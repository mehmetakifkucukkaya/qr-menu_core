#!/usr/bin/env bash
# ============================================================================
# scripts/backup.sh — the nightly backup for a customer-facing install.
#
# Why this exists: the agency service lives or dies on its tenants' data. A
# restaurant's menu, prices, photos and order history live in two places —
# Postgres and the `backend-media` volume. If the VPS dies and only one of
# them was backed up, that customer's service is over. So this backs up BOTH,
# verifies BOTH, and says so loudly when something is missing.
#
# Usage:
#   bash scripts/backup.sh                 # back up now
#   bash scripts/backup.sh --list          # list the backups on disk
#   bash scripts/backup.sh --verify-only   # re-verify the last backup, take nothing
#
# Configuration (environment variables, all optional):
#   BACKUP_DIR      where the dumps land        (default /var/backups/qr-menu)
#   RETENTION_DAYS  how long a dump is kept     (default 14)
#   ENV_FILE        the compose env file        (default .env.production)
#   COMPOSE_FILE    the compose file            (default docker-compose.production.yml)
#   OFFSITE_TARGET  rsync target for the offsite copy, e.g.
#                   user@host:/backups/qr-menu (default: off — set it in cron)
#
# Exit codes:
#   0 — backup taken and verified
#   1 — a step failed (nothing is deleted on a failure; the old dumps stay)
#   2 — the environment is not ready to back up (missing env file, no container)
#
# Schedule it with cron (see docs/DEPLOYMENT.md §5):
#   17 3 * * * /opt/agency-qr-menu/scripts/backup.sh >> /var/log/qr-menu-backup.log 2>&1
# ============================================================================
set -euo pipefail

# --- Configuration ----------------------------------------------------------
PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$PROJECT_DIR"

ENV_FILE="${ENV_FILE:-.env.production}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/qr-menu}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
OFFSITE_TARGET="${OFFSITE_TARGET:-}"

COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

log()  { echo "[backup $(date '+%H:%M:%S')] $*"; }
fail() { echo "❌ $*" >&2; exit "${2:-1}"; }

# --- Modes ------------------------------------------------------------------
MODE="backup"
for arg in "$@"; do
    case "$arg" in
        --list)         MODE="list" ;;
        --verify-only)  MODE="verify" ;;
        *)              echo "Unknown option: $arg" >&2; exit 1 ;;
    esac
done

# --- --list -----------------------------------------------------------------
if [[ "$MODE" == "list" ]]; then
    if [[ ! -d "$BACKUP_DIR" ]]; then
        echo "No backup directory yet ($BACKUP_DIR)."
        exit 0
    fi
    echo "Backups in $BACKUP_DIR (retention: $RETENTION_DAYS days):"
    ls -lh "$BACKUP_DIR" | tail -n +2
    exit 0
fi

# --- Preflight --------------------------------------------------------------
if [[ ! -f "$ENV_FILE" ]]; then
    fail "$ENV_FILE not found — nothing to back up from. Run: cp .env.production.example $ENV_FILE" 2
fi
if ! docker compose version >/dev/null 2>&1; then
    fail "docker compose is not available on this host." 2
fi
if ! "${COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -qx "postgres"; then
    fail "The postgres service is not running — a dump right now would be empty or partial." 2
fi

mkdir -p "$BACKUP_DIR"

# --- Verification helpers ---------------------------------------------------
# A dump that was never restored is not a backup, so every file is checked
# before it is written to disk as "good".
verify_db_dump() {
    local file="$1"
    # pg_restore --list parses the archive header and the table of contents.
    # It fails on a truncated or corrupt file; it does not touch the database.
    docker run --rm -v "$BACKUP_DIR:/b:ro" postgres:16-alpine \
        pg_restore --list "/b/$(basename "$file")" >/dev/null 2>&1
}

verify_media_archive() {
    local file="$1"
    gzip -t "$file"
}

if [[ "$MODE" == "verify" ]]; then
    latest_db="$(ls -1t "$BACKUP_DIR"/db-*.dump 2>/dev/null | head -1 || true)"
    latest_media="$(ls -1t "$BACKUP_DIR"/media-*.tar.gz 2>/dev/null | head -1 || true)"
    [[ -n "$latest_db" ]]    || fail "No database dump found in $BACKUP_DIR." 1
    [[ -n "$latest_media" ]] || fail "No media archive found in $BACKUP_DIR." 1
    verify_db_dump "$latest_db"    || fail "The last database dump is unreadable: $latest_db" 1
    verify_media_archive "$latest_media" || fail "The last media archive is corrupt: $latest_media" 1
    echo "✅ Last backup verified:"
    echo "   DB:    $latest_db"
    echo "   Media: $latest_media"
    exit 0
fi

# --- 1. Database ------------------------------------------------------------
DB_FILE="$BACKUP_DIR/db-$TIMESTAMP.dump"
log "Dumping Postgres → $(basename "$DB_FILE")"

# --no-owner / --no-acl: the dump is restored into a different role on another
# host, so it must not try to recreate the original owner.
# The database name and role are read inside the container, where the
# postgres image already exports them from the compose env file — the host
# does not have to know them.
"${COMPOSE[@]}" exec -T postgres \
    sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-acl' \
    > "$DB_FILE" || fail "pg_dump failed — the previous backups are untouched."

verify_db_dump "$DB_FILE" || fail "The dump did not pass verification: $DB_FILE"

# --- 2. Media (restaurant logos, menu photos, QR images) --------------------
# The backend writes uploads into the `backend-media` volume, mounted at
# /app/media. Tar it from inside the backend container — the volume name
# carries the compose project prefix, so guessing it from the host is fragile.
MEDIA_FILE="$BACKUP_DIR/media-$TIMESTAMP.tar.gz"
log "Archiving media → $(basename "$MEDIA_FILE")"

"${COMPOSE[@]}" exec -T backend \
    tar -czf - -C /app/media . \
    > "$MEDIA_FILE" || fail "The media archive failed — the previous backups are untouched."

verify_media_archive "$MEDIA_FILE" || fail "The media archive did not pass verification: $MEDIA_FILE"

# --- 3. Manifest ------------------------------------------------------------
MANIFEST="$BACKUP_DIR/manifest-$TIMESTAMP.json"
cat > "$MANIFEST" <<JSON
{
  "timestamp": "$TIMESTAMP",
  "database": "$(basename "$DB_FILE")",
  "database_bytes": $(wc -c < "$DB_FILE" | tr -d ' '),
  "media": "$(basename "$MEDIA_FILE")",
  "media_bytes": $(wc -c < "$MEDIA_FILE" | tr -d ' '),
  "database_sha256": "$(shasum -a 256 "$DB_FILE" | cut -d' ' -f1)",
  "media_sha256": "$(shasum -a 256 "$MEDIA_FILE" | cut -d' ' -f1)"
}
JSON

# --- 4. "latest" pointers ---------------------------------------------------
# restore.sh reads these when no file is named.
ln -sf "$(basename "$DB_FILE")"    "$BACKUP_DIR/db-latest.dump"
ln -sf "$(basename "$MEDIA_FILE")" "$BACKUP_DIR/media-latest.tar.gz"

# --- 5. Retention -----------------------------------------------------------
log "Removing dumps older than $RETENTION_DAYS days"
find "$BACKUP_DIR" -type f \( -name "db-*.dump" -o -name "media-*.tar.gz" -o -name "manifest-*.json" \) \
    -mtime "+$RETENTION_DAYS" -delete
# The symlinks must survive retention — they point at today's files.
ln -sf "$(basename "$DB_FILE")"    "$BACKUP_DIR/db-latest.dump"
ln -sf "$(basename "$MEDIA_FILE")" "$BACKUP_DIR/media-latest.tar.gz"

# --- 6. Offsite copy --------------------------------------------------------
# A backup on the same disk as the server is not a backup. Set OFFSITE_TARGET
# in the crontab environment (or in the script's environment) to enable.
if [[ -n "$OFFSITE_TARGET" ]]; then
    if command -v rsync >/dev/null 2>&1; then
        log "Copying to $OFFSITE_TARGET"
        rsync -az --partial "$DB_FILE" "$MEDIA_FILE" "$MANIFEST" "$OFFSITE_TARGET"
    else
        echo "⚠️  OFFSITE_TARGET is set but rsync is not installed — skipping the offsite copy." >&2
    fi
else
    echo "⚠️  OFFSITE_TARGET is not set — this backup only exists on this disk."
    echo "    Set it (e.g. user@host:/backups/qr-menu) so a lost VPS is not a lost customer."
fi

log "✅ Backup complete: $BACKUP_DIR"
echo "   DB:    $DB_FILE"
echo "   Media: $MEDIA_FILE"
echo "   Restore: bash scripts/restore.sh --yes"
