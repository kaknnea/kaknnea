#!/usr/bin/env bash
set -e
docker compose down -v
rm -rf backups
mkdir -p backups
