#!/usr/bin/env bash
set -euo pipefail

###############################################################################
# Deploy Kaknnea POS from local machine to VPS
#
# Steps:
# 1) Build frontend (Angular admin) and backend (Spring Boot) Docker images
# 2) Export images to tar files
# 3) Copy tar files to VPS
# 4) On VPS: load images, run backup-kaknnea-pos, then deploy-kaknnea-pos
#
# Prerequisites:
# - Docker installed and running on your Mac
# - You can SSH to the VPS as root (or a user with Docker perms)
# - On the VPS, these scripts already exist and are executable:
#     /usr/local/bin/backup-kaknnea-pos
#     /usr/local/bin/deploy-kaknnea-pos
###############################################################################

### CONFIG ####################################################################

# SSH user and host for your VPS
VPS_HOST="${VPS_HOST:-root@38.242.243.27}"

# Remote directory on VPS to store image tarballs and backups
REMOTE_DIR="${REMOTE_DIR:-/opt/kaknnea-backups}"

# Local project directory (this repo) on your Mac
PROJECT_DIR="${PROJECT_DIR:-$HOME/Documents/develop/kaknnea-pos}"

### IMPLEMENTATION ############################################################

echo ">>> Using VPS host: $VPS_HOST"
echo ">>> Using remote dir on VPS: $REMOTE_DIR"
echo ">>> Using local project dir: $PROJECT_DIR"

cd "$PROJECT_DIR"

echo ">>> Building Docker images locally..."

echo ">>> Building frontend image: kaknnea-pos-admin:latest"
docker build --platform=linux/amd64 -t kaknnea-pos-admin:latest \
  -f admin-panel-angular/Dockerfile.prod \
  admin-panel-angular

echo ">>> Building backend image: kaknnea-pos-backend:latest"
docker build --platform=linux/amd64 -t kaknnea-pos-backend:latest \
  backend-spring-boot

echo ">>> Exporting images to tar files..."

docker save -o kaknnea-pos-admin-new.tar kaknnea-pos-admin:latest
docker save -o kaknnea-pos-backend-new.tar kaknnea-pos-backend:latest

echo ">>> Ensuring remote backup directory exists on VPS..."
ssh "$VPS_HOST" "mkdir -p '$REMOTE_DIR'"

echo ">>> Copying image tar files to VPS..."
scp kaknnea-pos-admin-new.tar kaknnea-pos-backend-new.tar \
  "$VPS_HOST":"$REMOTE_DIR/"

echo ">>> Loading images and running backup + deploy on VPS..."
ssh "$VPS_HOST" "
  set -euo pipefail
  cd '$REMOTE_DIR' && \
  docker load -i kaknnea-pos-admin-new.tar && \
  docker load -i kaknnea-pos-backend-new.tar && \
  deploy-kaknnea-pos
"

echo ">>> Deployment completed successfully."

