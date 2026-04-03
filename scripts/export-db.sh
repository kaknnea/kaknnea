#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
#  export-db.sh  —  Export Kaknnea POS database from Docker
#
#  Usage:
#    ./scripts/export-db.sh              # full dump (schema + data)
#    ./scripts/export-db.sh --schema     # schema only
#    ./scripts/export-db.sh --data       # data only (no CREATE TABLE)
#    ./scripts/export-db.sh --compress   # gzip the output file
#    ./scripts/export-db.sh --out DIR    # custom output directory
#
#  The script must be run from the project root (where docker-compose.yml is).
# ──────────────────────────────────────────────────────────────
set -euo pipefail

# ── Defaults ──────────────────────────────────────────────────
SCHEMA_ONLY=false
DATA_ONLY=false
COMPRESS=false
OUT_DIR="backups"

# ── Load .env if present ──────────────────────────────────────
if [ -f .env ]; then
  set -a; . ./.env; set +a
fi

DB_USER="${DB_USER:-kaknnea}"
DB_PASS="${DB_PASSWORD:-kaknnea}"
DB_NAME="${DB_NAME:-kaknnea_pos}"

# ── Parse arguments ───────────────────────────────────────────
while [[ $# -gt 0 ]]; do
  case "$1" in
    --schema)    SCHEMA_ONLY=true ;;
    --data)      DATA_ONLY=true ;;
    --compress)  COMPRESS=true ;;
    --out)       OUT_DIR="$2"; shift ;;
    -h|--help)
      sed -n '2,12p' "$0" | sed 's/#//;s/^  //'
      exit 0 ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
  shift
done

# ── Locate the MySQL container ────────────────────────────────
CONTAINER=$(docker compose ps -q mysql 2>/dev/null || true)
if [ -z "$CONTAINER" ]; then
  echo "ERROR: MySQL container is not running. Start it with:"
  echo "  docker compose up -d mysql"
  exit 1
fi

# ── Build mysqldump flags ─────────────────────────────────────
DUMP_FLAGS="--single-transaction --routines --triggers --hex-blob"

if $SCHEMA_ONLY; then
  DUMP_FLAGS="$DUMP_FLAGS --no-data"
  SUFFIX="schema"
elif $DATA_ONLY; then
  DUMP_FLAGS="$DUMP_FLAGS --no-create-info"
  SUFFIX="data"
else
  SUFFIX="full"
fi

# ── Output file ───────────────────────────────────────────────
mkdir -p "$OUT_DIR"
TS=$(date +%Y%m%d_%H%M%S)
FILENAME="${DB_NAME}_${SUFFIX}_${TS}.sql"
OUT_PATH="${OUT_DIR}/${FILENAME}"

# ── Run dump ──────────────────────────────────────────────────
echo "Exporting '${DB_NAME}' (${SUFFIX}) from container ${CONTAINER:0:12}..."

docker exec "$CONTAINER" \
  mysqldump \
  -u"$DB_USER" \
  -p"$DB_PASS" \
  $DUMP_FLAGS \
  "$DB_NAME" \
  > "$OUT_PATH"

# ── Optional compression ──────────────────────────────────────
if $COMPRESS; then
  gzip "$OUT_PATH"
  OUT_PATH="${OUT_PATH}.gz"
fi

# ── Done ──────────────────────────────────────────────────────
SIZE=$(du -sh "$OUT_PATH" | cut -f1)
echo "Done: ${OUT_PATH}  (${SIZE})"
