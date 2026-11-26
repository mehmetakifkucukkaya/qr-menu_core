#!/usr/bin/env bash
# ============================================================================
# scripts/restore.sh — put a backup back on a customer-facing install.
#
# Two halves, because the service has two halves:
#   the database (menus, prices, orders, users) and the media volume
#   (restaurant logos, product photos, QR images). Restoring only one of
#   them leaves a broken menu — the photos are gone but the products are
#   still listed.
#
# Usage:
#   bash scripts/restore.sh                      # show what is available
#   bash scripts/restore.sh --db <file>          # restore a specific dump
#   bash scripts/restore.sh                      # restore the latest of both
#   bash scripts/restore.sh --db <file> --media <file> --yes
#
# --yes skips the confirmation. Without it the script asks before touching
# the database, because a restore overwrites live customer data.
#
# Configuration (environment variables, all optional):
#   ENV_FILE      (default .env.production)
#   COMPOSE_FILE  (default docker-compose.production.yml)
#   BACKUP_DIR    (default /var/backups/qr-menu)
#
# Exit codes:
#   0 — restored
#   1 — a step failed
#   2 — nothing to restore / environment not ready
# ============================================================================
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
cd "$PROJECT_DIR"

ENV_FILE="${ENV_FILE:-.env.production}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.production.yml}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/qr-menu}"

COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")

DB_FILE=""
MEDIA_FILE=""
ASSUME_YES=0

while [[ $# -gt 0 ]]; do
    case "$1" in
        --db)    DB_FILE="$2"; shift 2 ;;
        --media) MEDIA_FILE="$2"; shift 2 ;;
        --yes|-y) ASSUME_YES=1; shift ;;
        --help|-h) sed -n '2,30p' "${BASH_SOURCE[0]}"; exit 0 ;;
        *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
done

log()  { echo "[restore] $*"; }
fail() { echo "❌ $*" >&2; exit "${2:-1}"; }

# --- Pick the files ---------------------------------------------------------
if [[ ! -d "$BACKUP_DIR" ]]; then
    fail "No backup directory ($BACKUP_DIR). Nothing to restore." 2
fi

if [[ -z "$DB_FILE" ]]; then
    # The newest dump by name (the timestamp is in the filename), not by mtime:
    # a copied-in file must not become the "latest" by accident.
    DB_FILE="$(ls -1 "$BACKUP_DIR"/db-*.dump 2>/dev/null | sort | tail -1 || true)"
fi
if [[ -z "$MEDIA_FILE" ]]; then
    MEDIA_FILE="$(ls -1 "$BACKUP_DIR"/media-*.tar.gz 2>/dev/null | sort | tail -1 || true)"
fi

if [[ -z "$DB_FILE" && -z "$MEDIA_FILE" ]]; then
    echo "No backups found in $BACKUP_DIR."
    echo ""
    echo "Run a backup first:  bash scripts/backup.sh"
    exit 2
fi

echo "Available backups in $BACKUP_DIR:"
ls -lh "$BACKUP_DIR" | tail -n +2
echo ""
echo "Database: ${DB_FILE:-— none —}"
echo "Media:    ${MEDIA_FILE:-— none —}"
echo ""

if [[ -z "$DB_FILE" && -z "$MEDIA_FILE" ]]; then
    fail "Nothing selected to restore." 2
fi

if [[ ! -f "$ENV_FILE" ]]; then
    fail "$ENV_FILE not found." 2
fi
if ! "${COMPOSE[@]}" ps --status running --services 2>/dev/null | grep -qx "postgres"; then
    fail "The postgres service is not running." 2
fi

# --- Confirmation -----------------------------------------------------------
if [[ "$ASSUME_YES" -ne 1 ]]; then
    echo "This overwrites the live database and the media volume."
    read -r -p "Restore anyway? Type 'yes' to continue: " answer
    if [[ "$answer" != "yes" ]]; then
        echo "Aborted — nothing was changed."
        exit 0
    fi
fi

# --- 1. Database ------------------------------------------------------------
if [[ -n "$DB_FILE" ]]; then
    log "Restoring the database from $(basename "$DB_FILE")"
    # --clean --if-exists drops the objects that are in the way before
    # recreating them, so the restore works over a live database.
    "${COMPOSE[@]}" exec -T postgres \
        sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-acl' \
        < "$DB_FILE" || fail "pg_restore failed. The database may be in a partial state — check it before serving customers."
fi

# --- 2. Media ---------------------------------------------------------------
if [[ -n "$MEDIA_FILE" ]]; then
    log "Restoring the media volume from $(basename "$MEDIA_FILE")"
    # The backend container holds the volume at /app/media. Extract over it.
    "${COMPOSE[@]}" exec -T backend tar -xzf - -C /app/media \
        < "$MEDIA_FILE" || fail "The media restore failed — the database was already restored."
fi

# --- 3. Restart the backend so it re-reads the restored data ----------------
log "Restarting the backend"
"${COMPOSE[@]}" restart backend >/dev/null

log "✅ Restore complete."
echo "   Check: curl -fsS https://<domain>/health"
echo "   Then open one customer's menu and confirm its photos are there."
