#!/usr/bin/env bash
# ============================================================
# VPS Backup Script — runs via cron
# Backs up MySQL, keeps last 14 days
# Usage: ./vps-backup.sh
# Recommended cron: 0 2 * * * /opt/kaknnea-pos/scripts/vps-backup.sh >> /var/log/kaknnea-backup.log 2>&1
# ============================================================
set -euo pipefail

DEPLOY_DIR="/opt/kaknnea-pos"
BACKUP_DIR="/opt/kaknnea-backups"
KEEP_DAYS=14

cd "$DEPLOY_DIR"

# Load env vars
if [ -f .env.prod ]; then
  set -a; source .env.prod; set +a
fi

mkdir -p "$BACKUP_DIR"
TS=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/kaknnea_pos_${TS}.sql.gz"

echo "[$(date)] Starting backup → $BACKUP_FILE"

docker compose -f docker-compose.prod.yml --env-file .env.prod \
  exec -T mysql \
  mysqldump --no-tablespaces -u"${DB_USER}" -p"${DB_PASSWORD}" "${DB_NAME:-kaknnea_pos}" \
  | gzip > "$BACKUP_FILE"

echo "[$(date)] Backup complete: $(du -sh "$BACKUP_FILE" | cut -f1)"

# Remove backups older than KEEP_DAYS days
find "$BACKUP_DIR" -name "kaknnea_pos_*.sql.gz" -mtime +${KEEP_DAYS} -delete
echo "[$(date)] Cleaned backups older than ${KEEP_DAYS} days"
echo "[$(date)] Current backups:"
ls -lh "$BACKUP_DIR"
