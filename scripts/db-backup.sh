#!/usr/bin/env bash
set -e
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
mkdir -p backups
TS=$(date +%Y%m%d_%H%M%S)
docker exec -i $(docker compose ps -q mysql) mysqldump -u${DB_USER:-kaknnea} -p${DB_PASSWORD:-kaknnea} ${DB_NAME:-kaknnea_pos} > backups/kaknnea_pos_${TS}.sql
