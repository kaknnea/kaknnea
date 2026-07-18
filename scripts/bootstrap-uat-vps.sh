#!/usr/bin/env bash
set -euo pipefail

PROD_DIR="${PROD_DIR:-/opt/kaknnea-pos}"
UAT_DIR="${UAT_DIR:-/opt/kaknnea-pos-uat}"
UAT_BACKUP_DIR="${UAT_BACKUP_DIR:-/opt/kaknnea-backups/uat}"

if [[ ! -d "$PROD_DIR" ]]; then
  echo "ERROR: production deploy dir not found: $PROD_DIR" >&2
  exit 1
fi

mkdir -p "$UAT_DIR" "$UAT_BACKUP_DIR"

rsync -az \
  --exclude='.git' \
  --exclude='node_modules' \
  --exclude='target/' \
  --exclude='uploads' \
  --exclude='backend-spring-boot/uploads' \
  "$PROD_DIR/" "$UAT_DIR/"

cd "$UAT_DIR"

if [[ ! -f .env.uat ]]; then
  cp .env.uat.example .env.uat
  chmod 600 .env.uat
  echo "Created $UAT_DIR/.env.uat. Edit secrets before first deploy."
fi

chmod +x scripts/deploy-kaknnea-pos-uat scripts/vps-backup-uat.sh
ln -sf "$UAT_DIR/scripts/deploy-kaknnea-pos-uat" /usr/local/bin/deploy-kaknnea-pos-uat
ln -sf "$UAT_DIR/scripts/vps-backup-uat.sh" /usr/local/bin/backup-kaknnea-pos-uat

echo "UAT bootstrap complete."
echo "Next:"
echo "  1. Edit $UAT_DIR/.env.uat"
echo "  2. Run: deploy-kaknnea-pos-uat"
echo "  3. For HTTPS, configure DNS/certbot and host nginx using deploy/nginx/kaknnea-prod-uat.conf"
