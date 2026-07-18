#!/usr/bin/env bash
set -euo pipefail

DEPLOY_DIR="${DEPLOY_DIR:-/opt/kaknnea-pos-uat}"
BACKUP_DIR="${BACKUP_DIR:-/opt/kaknnea-backups/uat}"
KEEP_DAYS="${KEEP_DAYS:-14}"

cd "$DEPLOY_DIR"

if [ -f .env.uat ]; then
  set -a; source .env.uat; set +a
fi

mkdir -p "$BACKUP_DIR"
TS=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/kaknnea_pos_uat_${TS}.sql.gz"

echo "[$(date)] Starting UAT backup -> $BACKUP_FILE"

docker compose -f docker-compose.uat.yml --env-file .env.uat \
  exec -T mysql \
  mysqldump --no-tablespaces -u"${DB_USER}" -p"${DB_PASSWORD}" "${DB_NAME:-kaknnea_pos_uat}" \
  | gzip > "$BACKUP_FILE"

echo "[$(date)] UAT backup complete: $(du -sh "$BACKUP_FILE" | cut -f1)"
find "$BACKUP_DIR" -name "kaknnea_pos_uat_*.sql.gz" -mtime +${KEEP_DAYS} -delete
